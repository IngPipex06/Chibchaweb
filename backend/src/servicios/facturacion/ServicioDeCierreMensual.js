import { enTransaccion } from '../../config/baseDeDatos.js';
import { ChequeGateway } from '../../datos/gateways/facturacion/ChequeGateway.js';
import { CierreMensualGateway } from '../../datos/gateways/facturacion/CierreMensualGateway.js';
import { ComisionGateway } from '../../datos/gateways/facturacion/ComisionGateway.js';
import { FacturaGateway } from '../../datos/gateways/facturacion/FacturaGateway.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { DistribuidorGateway } from '../../datos/gateways/perfilesDistribuidores/DistribuidorGateway.js';
import { DominioGateway } from '../../datos/gateways/solicitudes/DominioGateway.js';
import { EstadoUsuario } from '../../dominio/controlAcceso/EstadoUsuario.js';
import { Cheque } from '../../dominio/facturacion/Cheque.js';
import { CierreMensual } from '../../dominio/facturacion/CierreMensual.js';
import { Comisión } from '../../dominio/facturacion/Comision.js';
import { Distribuidor } from '../../dominio/perfilesDistribuidores/Distribuidor.js';
import { Dominio } from '../../dominio/solicitudes/Dominio.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { leerPDF } from '../pdf.js';
import { describirCuenta } from '../perfiles/ServicioDePerfiles.js';
import { FORMATO_UUID } from '../validacion.js';
import { exigirPeríodo } from './ServicioDeFacturacion.js';

const hoy = () => new Date().toLocaleDateString('sv-SE');

/** Un mes solo se cierra cuando ya terminó. */
function exigirMesTerminado(período) {
	if (período >= hoy().slice(0, 7)) {
		throw new ErrorDeServicio(400, 'El periodo aún no ha terminado', 'período');
	}
}

async function obtenerOCrearCierre(período) {
	const existente = await new CierreMensualGateway().buscarPorPeríodo(período);
	if (existente) return existente;
	try {
		const id = await new CierreMensualGateway().insertar({ período });
		return { id, período, fechaEjecución: null };
	} catch (error) {
		if (error.code === '23505') throw new ErrorDeServicio(409, 'El cierre de este mes ya está en curso', 'período');
		throw error;
	}
}

/** Calcular categoría con los dominios asignados en el período y calcular la comisión sobre lo facturado. */
async function calcularComisión(fila, período) {
	const distribuidor = new Distribuidor(fila);
	for (const dominio of await new DominioGateway().listarPorDistribuidor(fila.id)) {
		if (dominio.fechaAsignación?.startsWith(período)) distribuidor.agregarDominioGestionado(new Dominio(dominio));
	}
	const cambióCategoría = distribuidor.recalcularCategoría();
	const montoFacturado = (await new FacturaGateway().listarPorTitular(fila.id))
		.filter((factura) => factura.período === período)
		.reduce((total, factura) => total + factura.monto, 0);
	const comisión = new Comisión({ período });
	comisión.calcular(distribuidor, montoFacturado);
	return { distribuidor, comisión, cambióCategoría };
}

/**
 * Cada distribuidor va en su transacción: lo ya procesado se conserva si el lote se interrumpe.
 * SERIALIZABLE: dos cierres a la vez no registran dos comisiones del mismo distribuidor.
 */
function guardarDistribuidor(cierreId, { distribuidor, comisión }) {
	return enTransaccion(async () => {
		const yaProcesados = await new ComisionGateway().listarPorCierre(cierreId);
		if (yaProcesados.some((fila) => fila.distribuidorId === distribuidor.id)) return null;
		await new DistribuidorGateway().actualizar({
			id: distribuidor.id,
			categoría: distribuidor.categoría,
			comisiónAplicable: distribuidor.comisiónAplicable,
		});
		const comisionId = await new ComisionGateway().insertar({
			cierreMensualId: cierreId,
			distribuidorId: distribuidor.id,
			monto: comisión.monto,
			porcentajeAplicado: comisión.porcentajeAplicado,
			período: comisión.período,
		});
		const { cheque } = comisión;
		if (!cheque) return { chequeId: null };
		const chequeId = await new ChequeGateway().insertar({
			comisionId,
			número: cheque.número,
			monto: cheque.monto,
			fechaGeneración: cheque.fechaGeneración,
		});
		return { chequeId };
	}, 'SERIALIZABLE');
}

/** Ejecutar cierre mensual del período. */
export async function ejecutarCierre(datos) {
	const período = exigirPeríodo(datos.período);
	exigirMesTerminado(período);
	const filaCierre = await obtenerOCrearCierre(período);
	if (filaCierre.fechaEjecución) throw new ErrorDeServicio(409, 'El mes ya está cerrado', 'período');

	const calculados = [];
	for (const fila of await new DistribuidorGateway().listar('')) {
		const titular = await new TitularGateway().buscarPorId(fila.id);
		const { estado, correo } = await describirCuenta(titular.usuarioId);
		if (estado !== EstadoUsuario.Activo) continue;
		calculados.push({ ...(await calcularComisión(fila, período)), correo });
	}

	const cierre = new CierreMensual({ id: filaCierre.id, período });
	for (const { comisión } of calculados) cierre.agregarComisión(comisión);
	cierre.ejecutar();

	const resultados = [];
	for (const calculado of calculados) {
		let guardado;
		try {
			guardado = await guardarDistribuidor(cierre.id, calculado);
		} catch (error) {
			if (error.code === '40001') throw new ErrorDeServicio(409, 'El cierre de este mes ya está en curso', 'período');
			throw error;
		}
		if (!guardado) continue;
		const { distribuidor, comisión, cambióCategoría, correo } = calculado;
		resultados.push({
			distribuidorId: distribuidor.id,
			razónSocial: distribuidor.razónSocial,
			categoría: distribuidor.categoría,
			comisión: comisión.monto,
			chequeId: guardado.chequeId,
			notificación: cambióCategoría
				? `Aviso simulado a ${correo}: su categoría cambió a ${distribuidor.categoría}`
				: null,
		});
	}
	await new CierreMensualGateway().actualizar({ id: cierre.id, fechaEjecución: cierre.fechaEjecución });

	return {
		período,
		distribuidoresProcesados: resultados.length,
		chequesGenerados: resultados.filter((resultado) => resultado.chequeId).length,
		cambiosDeCategoría: resultados.filter((resultado) => resultado.notificación).length,
		resultados,
	};
}

/** El cheque en PDF. */
export async function exportarCheque(id) {
	const fila = FORMATO_UUID.test(id) ? await new ChequeGateway().buscarPorId(id) : null;
	if (!fila) throw new ErrorDeServicio(404, 'El cheque no existe');
	const cheque = new Cheque(fila);
	return { número: cheque.número, contenido: await leerPDF(cheque.exportarPDF()) };
}

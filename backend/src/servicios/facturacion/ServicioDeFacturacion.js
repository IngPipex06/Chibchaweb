import { enTransaccion } from '../../config/baseDeDatos.js';
import { MESES_POR_PERIODICIDAD, TARIFAS } from '../../config/tarifas.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { FacturaGateway } from '../../datos/gateways/facturacion/FacturaGateway.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { ClienteGateway } from '../../datos/gateways/perfilesClientes/ClienteGateway.js';
import { DistribuidorGateway } from '../../datos/gateways/perfilesDistribuidores/DistribuidorGateway.js';
import { DominioGateway } from '../../datos/gateways/solicitudes/DominioGateway.js';
import { EstadoUsuario } from '../../dominio/controlAcceso/EstadoUsuario.js';
import { Factura } from '../../dominio/facturacion/Factura.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { FORMATO_UUID } from '../validacion.js';

const FORMATO_PERIODO = /^\d{4}-(0[1-9]|1[0-2])$/;

export function exigirPeríodo(valor) {
	if (typeof valor !== 'string' || !FORMATO_PERIODO.test(valor)) {
		throw new ErrorDeServicio(400, 'El periodo debe tener el formato AAAA-MM', 'período');
	}
	return valor;
}

const delPeríodo = (fecha, período) => typeof fecha === 'string' && fecha.startsWith(período);

/** Recuperar cargos del titular en el período. El distribuidor no tiene paquete: se le cobran los dominios asignados. */
async function recuperarCargos(titularId, período) {
	const cliente = await new ClienteGateway().buscarPorId(titularId);
	if (cliente) {
		const dominios = (await new DominioGateway().listarPorCliente(titularId)).filter((dominio) =>
			delPeríodo(dominio.fechaRegistro, período),
		);
		return {
			hosting: TARIFAS.paqueteMensual[cliente.tipoDePaquete] * MESES_POR_PERIODICIDAD[cliente.periodicidadDePago],
			dominios: dominios.length * TARIFAS.dominio,
			servicios: TARIFAS.servicios,
		};
	}
	if (await new DistribuidorGateway().buscarPorId(titularId)) {
		const dominios = (await new DominioGateway().listarPorDistribuidor(titularId)).filter((dominio) =>
			delPeríodo(dominio.fechaAsignación, período),
		);
		return { hosting: 0, dominios: dominios.length * TARIFAS.dominio, servicios: TARIFAS.servicios };
	}
	throw new ErrorDeServicio(404, 'El titular no existe');
}

const totalDe = (cargos) => cargos.hosting + cargos.dominios + cargos.servicios;

async function estáActivo(titularId) {
	const titular = await new TitularGateway().buscarPorId(titularId);
	const usuario = await new UsuarioGateway().buscarPorId(titular.usuarioId);
	return usuario.estado === EstadoUsuario.Activo;
}

async function yaFacturado(titularId, período) {
	return (await new FacturaGateway().listarPorTitular(titularId)).some((factura) => factura.período === período);
}

/** Consultar titulares con servicios por facturar en el período: activos, con cargos y sin factura del período. */
export async function listarTitularesPorFacturar(datos) {
	const período = exigirPeríodo(datos.período);
	const candidatos = [
		...(await new ClienteGateway().listar('')).map((fila) => ({ id: fila.id, tipo: 'Cliente', nombre: fila.nombreCompleto })),
		...(await new DistribuidorGateway().listar('')).map((fila) => ({ id: fila.id, tipo: 'Distribuidor', nombre: fila.razónSocial })),
	];
	const titulares = [];
	for (const candidato of candidatos) {
		if (!(await estáActivo(candidato.id)) || (await yaFacturado(candidato.id, período))) continue;
		const cargos = await recuperarCargos(candidato.id, período);
		if (totalDe(cargos) > 0) titulares.push({ ...candidato, cargos, total: totalDe(cargos) });
	}
	if (titulares.length === 0) throw new ErrorDeServicio(404, 'No hay titulares con servicios por facturar');
	return titulares;
}

/**
 * Generar factura del titular en el período.
 * SERIALIZABLE: dos generaciones a la vez no dejan dos facturas del mismo periodo ni el mismo número.
 */
export async function generarFactura(datos) {
	if (typeof datos.titularId !== 'string' || !FORMATO_UUID.test(datos.titularId)) {
		throw new ErrorDeServicio(404, 'El titular no existe');
	}
	const período = exigirPeríodo(datos.período);
	const cargos = await recuperarCargos(datos.titularId, período);
	if (!(await estáActivo(datos.titularId))) {
		throw new ErrorDeServicio(409, 'El titular está inhabilitado', 'titularId');
	}
	if (totalDe(cargos) === 0) throw new ErrorDeServicio(409, 'El titular no tiene cargos en el periodo', 'titularId');
	try {
		return await enTransaccion(async () => {
			if (await yaFacturado(datos.titularId, período)) {
				throw new ErrorDeServicio(409, 'El titular ya tiene una factura de ese periodo', 'período');
			}
			const factura = new Factura({
				número: await new FacturaGateway().siguienteNúmero(),
				pagador: datos.titularId,
				período,
				monto: totalDe(cargos),
			});
			factura.emitir();
			const fila = {
				titularPagadorId: factura.pagador,
				número: factura.número,
				fechaEmisión: factura.fechaEmisión,
				fechaVencimiento: factura.fechaVencimiento,
				período: factura.período,
				monto: factura.monto,
				estado: factura.estado,
			};
			const id = await new FacturaGateway().insertar(fila);
			return { id, ...fila, cargos };
		}, 'SERIALIZABLE');
	} catch (error) {
		if (error.code === '40001') throw new ErrorDeServicio(409, 'Hay otra factura en curso; intente de nuevo');
		throw error;
	}
}

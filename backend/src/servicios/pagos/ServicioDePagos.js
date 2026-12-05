import { enTransaccion } from '../../config/baseDeDatos.js';
import { FacturaGateway } from '../../datos/gateways/facturacion/FacturaGateway.js';
import { ComprobanteDePagoGateway } from '../../datos/gateways/pagos/ComprobanteDePagoGateway.js';
import { MedioDePagoGateway } from '../../datos/gateways/pagos/MedioDePagoGateway.js';
import { EstadoFactura } from '../../dominio/facturacion/EstadoFactura.js';
import { Factura } from '../../dominio/facturacion/Factura.js';
import { ComprobanteDePago } from '../../dominio/pagos/ComprobanteDePago.js';
import { EstadoComprobante } from '../../dominio/pagos/EstadoComprobante.js';
import { EstadoMedioDePago } from '../../dominio/pagos/EstadoMedioDePago.js';
import { OrigenRespaldo } from '../../dominio/respaldo/OrigenRespaldo.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { leerPDF } from '../pdf.js';
import { persistir } from '../perfiles/ServicioDePerfiles.js';
import { crearTarjeta, describirTarjeta, validarTarjeta } from './ServicioDeMediosDePago.js';

/** Gestionar área de pagos: la fachada solo ofrece las dos vías. */
const OPCIONES = Object.freeze(['Métodos de pago', 'Comprobantes']);

export function listarOpciones() {
	return OPCIONES;
}

async function exigirMedio(titularId, id) {
	const medio = await new MedioDePagoGateway().buscarPorId(id);
	if (!medio || medio.titularId !== titularId || medio.estado !== EstadoMedioDePago.Activa) {
		throw new ErrorDeServicio(404, 'La tarjeta no existe');
	}
	return medio;
}

async function exigirNoRegistrada(fila, idPropio = null) {
	const activas = await new MedioDePagoGateway().listarPorTitular(fila.titularId);
	const repetida = activas.some(
		(medio) =>
			medio.id !== idPropio &&
			medio.tipoTarjeta === fila.tipoTarjeta &&
			medio.numeroEnmascarado === fila.numeroEnmascarado &&
			medio.fechaExpiración === fila.fechaExpiración,
	);
	if (repetida) throw new ErrorDeServicio(409, 'La tarjeta ya está registrada en la cuenta', 'tarjeta');
}

function guardarAlta({ fila }) {
	return enTransaccion(async () => {
		await exigirNoRegistrada(fila);
		return new MedioDePagoGateway().insertar(fila);
	});
}

/** La fila anterior queda inactiva: los comprobantes ya emitidos no cambian de tarjeta. */
function guardarModificación({ id, fila }) {
	return enTransaccion(async () => {
		await exigirMedio(fila.titularId, id);
		await exigirNoRegistrada(fila, id);
		await new MedioDePagoGateway().inactivar(id);
		return new MedioDePagoGateway().insertar(fila);
	});
}

function persistirMedio(guardar, datos) {
	return persistir({
		guardar,
		datos,
		origen: OrigenRespaldo.MedioDePago,
		campos: [],
		obtener: async (id) => describirTarjeta(await new MedioDePagoGateway().buscarPorId(id)),
	});
}

export async function listarMedios(titularId) {
	return (await new MedioDePagoGateway().listarPorTitular(titularId)).map(describirTarjeta);
}

/** Agregar método de pago. */
export function agregarMedio(titularId, datos) {
	return persistirMedio(guardarAlta, { fila: { ...validarTarjeta(datos), titularId } });
}

/** Modificar método de pago. */
export function modificarMedio(titularId, id, datos) {
	return persistirMedio(guardarModificación, { id, fila: { ...validarTarjeta(datos), titularId } });
}

/** Eliminar método de pago: borrado lógico. */
export async function eliminarMedio(titularId, id) {
	await exigirMedio(titularId, id);
	await new MedioDePagoGateway().inactivar(id);
}

/** Con la base de vuelta: reintentar la línea no duplica la tarjeta ni revive una eliminada. */
function aplicarMedio({ id, fila }) {
	return enTransaccion(async () => {
		if (id) {
			const anterior = await new MedioDePagoGateway().buscarPorId(id);
			if (anterior?.estado !== EstadoMedioDePago.Activa) return;
			await new MedioDePagoGateway().inactivar(id);
		}
		const activas = await new MedioDePagoGateway().listarPorTitular(fila.titularId);
		const yaEstá = activas.some(
			(medio) =>
				medio.tipoTarjeta === fila.tipoTarjeta &&
				medio.numeroEnmascarado === fila.numeroEnmascarado &&
				medio.fechaExpiración === fila.fechaExpiración,
		);
		if (!yaEstá) await new MedioDePagoGateway().insertar(fila);
	});
}

/** Se combinan en scripts/reconciliar.js. */
export const aplicadoresDeRespaldoDePagos = Object.freeze({
	[OrigenRespaldo.MedioDePago]: aplicarMedio,
});

/**
 * Cobro de una factura: exitoso, fallido o sin medio de pago.
 * SERIALIZABLE: si dos cobros de la misma factura chocan, uno falla con 40001 y no se cobra dos veces.
 */
async function cobrarFactura(id) {
	return enTransaccion(async () => {
		const fila = await new FacturaGateway().buscarPorId(id);
		if (!fila || fila.estado === EstadoFactura.Pagada) return null;
		const [medio] = await new MedioDePagoGateway().listarPorTitular(fila.titularPagadorId);
		if (!medio) return 'sinMedioDePago';
		const factura = new Factura(fila);
		const comprobante = new ComprobanteDePago().procesarCobro(factura, crearTarjeta(medio));
		await new ComprobanteDePagoGateway().insertar({
			facturaId: id,
			medioDePagoId: medio.id,
			monto: comprobante.monto,
			fecha: comprobante.fecha,
			estado: comprobante.estado,
		});
		if (comprobante.estado !== EstadoComprobante.Exitoso) return 'fallidos';
		factura.marcarPagada();
		await new FacturaGateway().actualizar({ id, estado: factura.estado });
		return 'exitosos';
	}, 'SERIALIZABLE');
}

/** Ejecutar cobros: lo dispara el Administrador y el sistema recorre las facturas por cobrar. */
export async function ejecutarCobros() {
	const resumen = { exitosos: 0, fallidos: 0, sinMedioDePago: 0 };
	for (const { id } of await new FacturaGateway().listarPorCobrar()) {
		let resultado;
		try {
			resultado = await cobrarFactura(id);
		} catch (error) {
			if (error.code === '40001') throw new ErrorDeServicio(409, 'Hay otro cobro en curso; intente de nuevo');
			throw error;
		}
		if (resultado) resumen[resultado] += 1;
	}
	return resumen;
}

async function describirComprobante(fila) {
	const factura = await new FacturaGateway().buscarPorId(fila.facturaId);
	const medio = await new MedioDePagoGateway().buscarPorId(fila.medioDePagoId);
	return {
		id: fila.id,
		factura: factura.número,
		período: factura.período,
		monto: fila.monto,
		fecha: fila.fecha,
		estado: fila.estado,
		tipoTarjeta: medio.tipoTarjeta,
		numeroEnmascarado: medio.numeroEnmascarado,
	};
}

/** Ver comprobantes. */
export async function listarComprobantes(titularId) {
	const filas = await new ComprobanteDePagoGateway().listarPorTitular(titularId);
	return Promise.all(filas.map(describirComprobante));
}

async function exigirComprobante(titularId, id) {
	const fila = await new ComprobanteDePagoGateway().buscarPorId(id);
	const factura = fila && (await new FacturaGateway().buscarPorId(fila.facturaId));
	if (!factura || factura.titularPagadorId !== titularId) throw new ErrorDeServicio(404, 'El comprobante no existe');
	return { fila, factura };
}

export async function obtenerComprobante(titularId, id) {
	const { fila } = await exigirComprobante(titularId, id);
	return describirComprobante(fila);
}

/** Descargar el comprobante en PDF, sea cual sea su estado. */
export async function exportarComprobante(titularId, id) {
	const { fila, factura } = await exigirComprobante(titularId, id);
	const medio = await new MedioDePagoGateway().buscarPorId(fila.medioDePagoId);
	const comprobante = new ComprobanteDePago({ ...fila, factura: new Factura(factura), medioDePago: crearTarjeta(medio) });
	const documento = comprobante.exportarPDF();
	return { factura: factura.número, contenido: await leerPDF(documento) };
}

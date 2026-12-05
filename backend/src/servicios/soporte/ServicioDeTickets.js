import { enTransaccion } from '../../config/baseDeDatos.js';
import { DominioGateway } from '../../datos/gateways/solicitudes/DominioGateway.js';
import { TicketGateway } from '../../datos/gateways/soporte/TicketGateway.js';
import { TécnicoDeSoporte } from '../../dominio/perfilesPersonal/TecnicoDeSoporte.js';
import { NivelDeServicio } from '../../dominio/soporte/NivelDeServicio.js';
import { Prioridad } from '../../dominio/soporte/Prioridad.js';
import { Ticket } from '../../dominio/soporte/Ticket.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { NOMBRE_DE_NIVEL } from '../controlAcceso/ServicioDeCuentas.js';
import { FORMATO_UUID, exigirOpcion, exigirTexto } from '../validacion.js';
import { crearEstado, textoDeEstado } from './FabricaDeEstadoTicket.js';

const LARGO_DE_TEXTO = 500;
const RESUELTO = 'Resuelto';
const ESTADOS_DE_COLA = Object.freeze({
	Abierto: 'Abierto',
	EnProgreso: 'EnProgreso',
	Rezagado: 'Rezagado-SLAVencido',
});

function armarTicket(fila) {
	return new Ticket({
		...fila,
		nivelActual: NivelDeServicio[fila.nivelActual],
		estado: crearEstado(fila.estado),
		técnicoAsignado: fila.tecnicoAsignadoId ? new TécnicoDeSoporte({ id: fila.tecnicoAsignadoId }) : null,
	});
}

function filaDeTicket(ticket) {
	return {
		id: ticket.id,
		estado: textoDeEstado(ticket.estado),
		nivelActual: NOMBRE_DE_NIVEL.get(ticket.nivelActual),
		tecnicoAsignadoId: ticket.técnicoAsignado?.id ?? null,
		fechaInicioSLA: ticket.fechaInicioSLA,
		solución: ticket.solución,
		fechaToma: ticket.fechaToma,
		motivoEscalamiento: ticket.motivoEscalamiento,
		notaDeAvance: ticket.notaDeAvance,
	};
}

async function describirTicket(fila) {
	const dominio = await new DominioGateway().buscarPorId(fila.dominioId);
	return { ...fila, dominio: dominio?.nombre ?? null };
}

async function obtenerTicket(id) {
	const fila = await new TicketGateway().buscarPorId(id);
	if (!fila) throw new ErrorDeServicio(404, 'El ticket no existe');
	return describirTicket(fila);
}

/** Consultar dominios del cliente, para elegir sobre cuál abre la solicitud de soporte. */
export const listarSitios = (clienteId) => new DominioGateway().listarPorCliente(clienteId);

/** Enviar solicitud de soporte: fechaInicioSLA arranca el plazo; el temporizador lo revisa desde fuera. */
export async function abrirTicket(clienteId, datos) {
	const dominioId = exigirTexto(datos.dominioId, 'dominioId');
	const descripción = exigirTexto(datos.descripción, 'descripción', LARGO_DE_TEXTO);
	const prioridad = exigirOpcion(datos.prioridad, Prioridad, 'prioridad');
	const dominio = FORMATO_UUID.test(dominioId) ? await new DominioGateway().buscarPorId(dominioId) : null;
	if (dominio?.clienteId !== clienteId) throw new ErrorDeServicio(404, 'El sitio no existe', 'dominioId');
	const ahora = new Date();
	const id = await new TicketGateway().insertar({
		solicitanteId: clienteId,
		dominioId,
		descripción,
		prioridad,
		fechaCreación: ahora,
		fechaInicioSLA: ahora,
	});
	return obtenerTicket(id);
}

export async function listarTicketsDelCliente(clienteId) {
	return Promise.all((await new TicketGateway().listarPorSolicitante(clienteId)).map(describirTicket));
}

/**
 * Gestionar solicitudes de soporte: la cola del nivel del técnico; sin tickets del nivel el tablero queda vacío.
 * Al acceder al módulo, antes de mostrar las solicitudes, se escalan las vencidas.
 */
export async function verTablero(técnico, filtros) {
	const { estado, prioridad } = filtros;
	if (estado !== undefined) exigirOpcion(estado, ESTADOS_DE_COLA, 'estado');
	if (prioridad !== undefined) exigirOpcion(prioridad, Prioridad, 'prioridad');
	await escalarTicketsVencidos();
	const filas = (await new TicketGateway().listarPorNivel(técnico.nivelDeServicio)).filter(
		(fila) =>
			fila.estado !== RESUELTO &&
			(estado === undefined || fila.estado === estado) &&
			(prioridad === undefined || fila.prioridad === prioridad),
	);
	return Promise.all(filas.map(describirTicket));
}

/**
 * El estado decide: si la operación no vale en él, devuelve falso y el servicio responde 409.
 * SERIALIZABLE: si dos técnicos operan el mismo ticket a la vez, uno recibe 409.
 */
async function operar(id, exigirAcceso, operación) {
	try {
		await enTransaccion(async () => {
			const fila = await new TicketGateway().buscarPorId(id);
			if (!fila) throw new ErrorDeServicio(404, 'El ticket no existe');
			exigirAcceso(fila);
			const ticket = armarTicket(fila);
			if (!operación(ticket)) {
				throw new ErrorDeServicio(409, 'La operación no es válida en el estado actual del ticket');
			}
			await new TicketGateway().actualizar(filaDeTicket(ticket));
		}, 'SERIALIZABLE');
	} catch (error) {
		if (error.code === '40001') throw new ErrorDeServicio(409, 'Otro técnico está operando este ticket');
		throw error;
	}
	return obtenerTicket(id);
}

function delNivel(técnico) {
	return (fila) => {
		if (NivelDeServicio[fila.nivelActual] !== técnico.nivelDeServicio) {
			throw new ErrorDeServicio(403, 'El ticket no es de su nivel');
		}
	};
}

function asignadoA(técnico) {
	return (fila) => {
		if (fila.tecnicoAsignadoId !== técnico.id) {
			throw new ErrorDeServicio(403, 'El ticket no está asignado a este técnico');
		}
	};
}

export function tomarTicket(técnico, id) {
	return operar(id, delNivel(técnico), (ticket) => ticket.tomar(técnico));
}

/** Al resolver se avisa al cliente: un aviso simulado, no hay correo. */
export async function resolverTicket(técnico, id, datos) {
	const solución = exigirTexto(datos.solución, 'solución', LARGO_DE_TEXTO);
	const ticket = await operar(id, asignadoA(técnico), (objeto) => objeto.resolver(solución));
	return { ...ticket, notificación: 'Aviso simulado al cliente: su solicitud de soporte fue resuelta' };
}

/** El motivo queda en el ticket; guarda solo el último. */
export function escalarTicket(técnico, id, datos) {
	const motivo = exigirTexto(datos.motivo, 'motivo', LARGO_DE_TEXTO);
	return operar(id, asignadoA(técnico), (ticket) => ticket.escalarManualmente(motivo));
}

/** El ticket sigue en su estado y el SLA corriendo; guarda solo la última nota. */
export function anotarAvance(técnico, id, datos) {
	const nota = exigirTexto(datos.nota, 'nota', LARGO_DE_TEXTO);
	return operar(id, asignadoA(técnico), (ticket) => ticket.registrarNota(nota));
}

/** Escalar solicitudes vencidas: se incluye al acceder al módulo; quien decide si venció es el ticket. */
export async function escalarTicketsVencidos() {
	let escalados = 0;
	for (const nivel of [NivelDeServicio.Nivel1, NivelDeServicio.Nivel2, NivelDeServicio.Nivel3]) {
		for (const { id, estado } of await new TicketGateway().listarPorNivel(nivel)) {
			if (estado === RESUELTO) continue;
			try {
				const escalado = await enTransaccion(async () => {
					const ticket = armarTicket(await new TicketGateway().buscarPorId(id));
					if (!ticket.estáVencido() || !ticket.escalarPorVencimiento()) return false;
					await new TicketGateway().actualizar(filaDeTicket(ticket));
					return true;
				}, 'SERIALIZABLE');
				if (escalado) escalados += 1;
			} catch (error) {
				if (error.code !== '40001') throw error;
			}
		}
	}
	return escalados;
}

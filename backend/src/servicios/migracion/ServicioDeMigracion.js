import { createHash, randomBytes } from 'node:crypto';
import { consultar, enTransaccion, esCaidaDeBase } from '../../config/baseDeDatos.js';
import { generarHash } from '../../config/hash.js';
import { UsuarioGateway } from '../../datos/gateways/controlAcceso/UsuarioGateway.js';
import { EntradaDeInconsistenciaGateway } from '../../datos/gateways/migracion/EntradaDeInconsistenciaGateway.js';
import { HistorialDeMigracionGateway } from '../../datos/gateways/migracion/HistorialDeMigracionGateway.js';
import { ProcesoDeMigracionGateway } from '../../datos/gateways/migracion/ProcesoDeMigracionGateway.js';
import { PuntoDeControlMigracionGateway } from '../../datos/gateways/migracion/PuntoDeControlMigracionGateway.js';
import { ReglaIncumplidaGateway } from '../../datos/gateways/migracion/ReglaIncumplidaGateway.js';
import { MedioDePagoGateway } from '../../datos/gateways/pagos/MedioDePagoGateway.js';
import { TitularGateway } from '../../datos/gateways/perfiles/TitularGateway.js';
import { ClienteGateway } from '../../datos/gateways/perfilesClientes/ClienteGateway.js';
import { EmpleadoGateway } from '../../datos/gateways/perfilesPersonal/EmpleadoGateway.js';
import { DominioGateway } from '../../datos/gateways/solicitudes/DominioGateway.js';
import { EntradaDeInconsistencia } from '../../dominio/migracion/EntradaDeInconsistencia.js';
import { EstadoMigración } from '../../dominio/migracion/EstadoMigracion.js';
import { HistorialDeMigración } from '../../dominio/migracion/HistorialDeMigracion.js';
import { ProcesoDeMigración } from '../../dominio/migracion/ProcesoDeMigracion.js';
import { PuntoDeControlMigración } from '../../dominio/migracion/PuntoDeControlMigracion.js';
import { RegistroLegado } from '../../dominio/migracion/RegistroLegado.js';
import { TarjetaDiners } from '../../dominio/pagos/TarjetaDiners.js';
import { TarjetaMastercard } from '../../dominio/pagos/TarjetaMastercard.js';
import { TarjetaVisa } from '../../dominio/pagos/TarjetaVisa.js';
import { OrigenRespaldo } from '../../dominio/respaldo/OrigenRespaldo.js';
import { ErrorDeServicio } from '../ErrorDeServicio.js';
import { ROL_POR_TIPO, exigirRol } from '../controlAcceso/ServicioDeCuentas.js';
import { tipoDeTarjeta } from '../pagos/ServicioDeMediosDePago.js';
import { respaldarEnArchivo } from '../respaldo/ServicioDeContingencia.js';
import { exigirTexto } from '../validacion.js';

const TAMAÑO_DE_BLOQUE = 100;
const TIPO_DOCUMENTO_LEGADO = 'Legado';
// El cliente migrado reclama su cuenta con Recuperar Contraseña: la contraseña migrada es aleatoria y nadie la conoce.
const PREGUNTA_DE_RECLAMO = 'Escriba su ID de cliente anterior seguido de los últimos 4 dígitos de su tarjeta';
const ALERTA_DE_CONTINGENCIA =
	'La base de datos no está disponible: la migración queda pausada y el bloque en curso respaldado para reconciliar';
const VIOLACION_DE_UNICIDAD = '23505';
const CONFLICTO_DE_SERIALIZACION = '40001';
const POSIBLE_NUMERO_DE_TARJETA = /\d[\d -]{10,}\d/g;
const MAXIMO_MOTIVO = 255;
const MOTIVO_DE_CONFLICTO = 'duplicado: correo, documento o dominio ya registrados';

// Una sola corrida a la vez, y una en curso no se reanuda. En memoria: si el proceso cae, queda reanudable.
const enCurso = new Set();

const hoy = () => new Date().toLocaleDateString('sv-SE');

/** Huella del archivo legado: el punto de control la guarda para detectar un archivo alterado al reanudar. */
const huellaDe = (archivo) => createHash('sha256').update(archivo).digest('hex');

function exigirArchivo(archivo) {
	if (!Buffer.isBuffer(archivo) || archivo.length === 0) {
		throw new ErrorDeServicio(400, 'Debe cargar el archivo legado en formato CSV', 'archivo');
	}
}

/**
 * Lee las filas del archivo, ya verificado por ProcesoDeMigración.ejecutar, como registros legados.
 * El texto original se guarda con el número de tarjeta enmascarado.
 */
function leerRegistros(archivo) {
	const [, ...líneas] = archivo.toString('utf8').split(/\r?\n/);
	return líneas.flatMap((línea, índice) => {
		if (línea.trim() === '') return [];
		const columnas = línea.split(',').map((columna) => columna.trim());
		const [idClienteLegado, nombre, dominio, planDeHosting, estado, tarjeta, correo] = columnas.length === 7 ? columnas : [columnas[0]];
		return [
			{
				registro: new RegistroLegado({
					correo: correo?.toLowerCase(),
					dominio: dominio?.toLowerCase(),
					estado,
					idClienteLegado,
					nombre,
					númeroDeLínea: índice + 2,
					planDeHosting,
					tarjeta,
				}),
				texto: línea.trim().replace(POSIBLE_NUMERO_DE_TARJETA, (número) => número.slice(-4).padStart(número.length, '*')),
			},
		];
	});
}

/** Fila de la tarjeta lista para guardar; la franquicia se reconoce por el prefijo del número. */
function tarjetaParaGuardar(registro) {
	const [, número, mes, año] = /^(\d+)\|(\d{2})\/(\d{4})$/.exec(registro.tarjeta);
	const fechaExpiración = new Date(Date.UTC(Number(año), Number(mes), 0)).toISOString().slice(0, 10);
	const tarjeta = [TarjetaVisa, TarjetaMastercard, TarjetaDiners]
		.map((Tarjeta) => new Tarjeta({ numero: número, fechaExpiración }))
		.find((candidata) => candidata.validarPrefijo());
	return {
		fila: { tipoTarjeta: tipoDeTarjeta(tarjeta), numeroEnmascarado: tarjeta.numeroEnmascarado, fechaExpiración: tarjeta.fechaExpiración },
		últimosDígitos: número.slice(-4),
	};
}

async function prepararCliente(registro) {
	const [paquete, , periodicidad] = registro.planDeHosting.split('/');
	const { fila: tarjeta, últimosDígitos } = tarjetaParaGuardar(registro);
	const [contraseña, respuestaSeguridad] = await Promise.all([
		generarHash(randomBytes(32).toString('hex')),
		generarHash(`${registro.idClienteLegado}${últimosDígitos}`),
	]);
	return {
		cuenta: { correo: registro.correo, contraseña, preguntaSeguridad: PREGUNTA_DE_RECLAMO, respuestaSeguridad, estado: registro.estado },
		cliente: {
			nombreCompleto: registro.nombre,
			tipoDocumento: TIPO_DOCUMENTO_LEGADO,
			numeroDocumento: registro.idClienteLegado,
			tipoDePaquete: paquete,
			periodicidadDePago: periodicidad,
		},
		tarjeta,
		dominio: registro.dominio,
	};
}

/** Lo que el reporte necesita de una fila leída; se puede respaldar en el archivo de contingencia. */
function origenDe({ registro, texto }, fecha) {
	return { texto, númeroDeLínea: registro.númeroDeLínea, idClienteLegado: registro.idClienteLegado, fecha };
}

/** Una entrada por registro, con todas sus reglas incumplidas. */
function crearEntrada({ texto, númeroDeLínea, idClienteLegado, fecha }, reglas) {
	return new EntradaDeInconsistencia({
		fecha,
		motivo: `Línea ${númeroDeLínea}, registro ${idClienteLegado ?? 'sin id'}: ${reglas.join('; ')}`.slice(0, MAXIMO_MOTIVO),
		númeroDeLínea,
		registroOriginal: texto,
		reglasIncumplidas: reglas,
	});
}

function filaDeEntrada(entrada) {
	return {
		registroOriginal: entrada.registroOriginal,
		motivo: entrada.motivo,
		fecha: entrada.fecha,
		numeroDeLinea: entrada.númeroDeLínea,
		reglasIncumplidas: entrada.reglasIncumplidas,
	};
}

/**
 * Lo que el registro no puede saber solo: si su id ya se migró o si su documento, correo o dominio ya existen,
 * en la base o antes en el mismo archivo.
 */
async function cotejar(registro, vistos) {
	const [documento, cuenta, dominio] = await Promise.all([
		new ClienteGateway().buscarPorNumeroDocumento(registro.idClienteLegado ?? ''),
		new UsuarioGateway().buscarPorCorreo(registro.correo ?? ''),
		new DominioGateway().buscarPorNombre(registro.dominio ?? ''),
	]);
	const reglas = [];
	if (documento && documento.tipoDocumento !== TIPO_DOCUMENTO_LEGADO) reglas.push('duplicado: documento ya registrado');
	if (cuenta || vistos.correos.has(registro.correo)) reglas.push('duplicado: correo ya registrado');
	if (dominio || vistos.dominios.has(registro.dominio)) reglas.push('duplicado: dominio ya registrado');
	return {
		yaMigrado: documento?.tipoDocumento === TIPO_DOCUMENTO_LEGADO || vistos.ids.has(registro.idClienteLegado),
		reglas,
	};
}

/** Validar registro de cada fila del bloque; los duplicados del mismo id se omiten y los inválidos van al reporte. */
async function clasificarBloque(proceso, leídos, vistos, fecha) {
	const clasificado = { clientes: [], entradas: [], duplicados: 0 };
	for (const leído of leídos) {
		const { registro } = leído;
		const { yaMigrado, reglas } = await cotejar(registro, vistos);
		if (yaMigrado) {
			clasificado.duplicados += 1;
			continue;
		}
		const válido = registro.validar();
		const incumplidas = [...registro.reglasIncumplidas, ...reglas];
		if (válido && incumplidas.length === 0) {
			vistos.ids.add(registro.idClienteLegado);
			vistos.correos.add(registro.correo);
			vistos.dominios.add(registro.dominio);
			clasificado.clientes.push({ ...(await prepararCliente(registro)), conflicto: origenDe(leído, fecha) });
		} else {
			const entrada = crearEntrada(origenDe(leído, fecha), incumplidas);
			proceso.agregarEntradaDeInconsistencia(entrada);
			clasificado.entradas.push(filaDeEntrada(entrada));
		}
	}
	return clasificado;
}

async function enPuntoDeGuardado(trabajo) {
	await consultar('SAVEPOINT registro');
	try {
		await trabajo();
		await consultar('RELEASE SAVEPOINT registro');
	} catch (error) {
		if (!esCaidaDeBase(error)) await consultar('ROLLBACK TO SAVEPOINT registro');
		throw error;
	}
}

async function insertarCliente({ cuenta, cliente, tarjeta, dominio }, rolId, fecha) {
	const usuarioId = await new UsuarioGateway().insertar({ ...cuenta, rolId });
	const id = await new TitularGateway().insertar({ usuarioId });
	await new ClienteGateway().insertar({ ...cliente, id });
	await new MedioDePagoGateway().insertar({ ...tarjeta, titularId: id });
	await new DominioGateway().insertar({ nombre: dominio, clienteId: id, fechaRegistro: fecha });
}

async function insertarEntrada(procesoId, { reglasIncumplidas, ...entrada }) {
	const entradaId = await new EntradaDeInconsistenciaGateway().insertar({ ...entrada, procesoMigracionId: procesoId });
	for (const regla of reglasIncumplidas) await new ReglaIncumplidaGateway().insertar({ entradaId, regla });
}

/**
 * Un bloque, el avance del proceso y su punto de control son una transacción: nunca se separan.
 * Lo mismo aplica al reconciliar. Devuelve también las entradas que no se pudieron escribir.
 */
async function guardarBloque({ procesoId, historialId, huellaArchivo, fecha, avance, clientes, entradas }) {
	return enTransaccion(async () => {
		const rol = await exigirRol(ROL_POR_TIPO.Cliente);
		const conflictos = [];
		let migrados = 0;
		for (const { conflicto, ...nuevo } of clientes) {
			try {
				await enPuntoDeGuardado(() => insertarCliente(nuevo, rol.id, fecha));
				migrados += 1;
			} catch (error) {
				if (error.code !== VIOLACION_DE_UNICIDAD) throw error;
				conflictos.push(filaDeEntrada(crearEntrada(conflicto, [MOTIVO_DE_CONFLICTO])));
			}
		}
		const retenidas = [];
		for (const entrada of [...entradas, ...conflictos]) {
			try {
				await enPuntoDeGuardado(() => insertarEntrada(procesoId, entrada));
			} catch (error) {
				// Si no se puede escribir el reporte, el registro igual se descarta y la entrada queda en el resumen.
				if (esCaidaDeBase(error)) throw error;
				retenidas.push(entrada);
			}
		}
		const proceso = new ProcesoDeMigración({ ...avance, registrosMigrados: avance.registrosMigrados + migrados });
		const punto = proceso.crearPuntoDeControl();
		punto.huellaArchivo = huellaArchivo;
		await new ProcesoDeMigracionGateway().actualizar({
			id: procesoId,
			posicionActual: proceso.posiciónActual,
			registrosMigrados: proceso.registrosMigrados,
			duplicadosOmitidos: proceso.duplicadosOmitidos,
		});
		const puntoId = await new PuntoDeControlMigracionGateway().insertar(filaDePunto(punto, historialId));
		return { migrados, retenidas, punto: new PuntoDeControlMigración({ ...filaAPunto(punto), id: puntoId }) };
	});
}

function filaDePunto(punto, historialId) {
	return {
		historialId,
		posicion: punto.posición,
		fecha: punto.fecha,
		registrosMigrados: punto.registrosMigrados,
		duplicadosOmitidos: punto.duplicadosOmitidos,
		huellaArchivo: punto.huellaArchivo,
	};
}

function filaAPunto(fila) {
	return {
		id: fila.id,
		posición: fila.posición ?? fila.posicion,
		fecha: fila.fecha,
		registrosMigrados: fila.registrosMigrados,
		duplicadosOmitidos: fila.duplicadosOmitidos,
		huellaArchivo: fila.huellaArchivo,
	};
}

function procesoDesdeFila(fila) {
	return new ProcesoDeMigración({
		id: fila.id,
		administrador: fila.administradorId,
		duplicadosOmitidos: fila.duplicadosOmitidos,
		estado: fila.estado,
		fechaEjecución: fila.fechaEjecución,
		nombreArchivo: fila.nombreArchivo,
		posiciónActual: fila.posicionActual,
		registrosMigrados: fila.registrosMigrados,
	});
}

async function resumir(proceso, retenidas) {
	const entradas = await new EntradaDeInconsistenciaGateway().listarPorProceso(proceso.id);
	return {
		id: proceso.id,
		estado: proceso.estado,
		posición: proceso.posiciónActual,
		registrosMigrados: proceso.registrosMigrados,
		duplicadosOmitidos: proceso.duplicadosOmitidos,
		inconsistencias: entradas.length + retenidas.length,
		...(retenidas.length > 0 && {
			reporteIncompleto: true,
			aviso: 'No se pudo escribir todo el reporte de inconsistencias: revise el medio de salida',
			entradasRetenidas: retenidas,
		}),
	};
}

/** Migrar datos legados: por bloques desde la posición actual, con un punto de control tras cada bloque. */
async function procesar(proceso, historial, archivo) {
	const leídos = leerRegistros(archivo);
	const huellaArchivo = huellaDe(archivo);
	const vistos = { ids: new Set(), correos: new Set(), dominios: new Set() };
	const retenidas = [];
	const fecha = hoy();
	enCurso.add(proceso.id);
	let pendienteDeRespaldo = null;
	try {
		while (proceso.posiciónActual < leídos.length) {
			const bloque = leídos.slice(proceso.posiciónActual, proceso.posiciónActual + TAMAÑO_DE_BLOQUE);
			const { clientes, entradas, duplicados } = await clasificarBloque(proceso, bloque, vistos, fecha);
			const datos = {
				procesoId: proceso.id,
				historialId: historial.id,
				huellaArchivo,
				fecha,
				avance: {
					posiciónActual: proceso.posiciónActual + bloque.length,
					registrosMigrados: proceso.registrosMigrados,
					duplicadosOmitidos: proceso.duplicadosOmitidos + duplicados,
				},
				clientes,
				entradas,
			};
			pendienteDeRespaldo = datos;
			const resultado = await guardarBloque(datos);
			pendienteDeRespaldo = null;
			retenidas.push(...resultado.retenidas);
			proceso.restaurarDesde(resultado.punto);
			historial.guardarPunto(resultado.punto);
			const fila = await new ProcesoDeMigracionGateway().buscarPorId(proceso.id);
			if (fila.estado === EstadoMigración.Pausado) {
				proceso.pausar();
				return await resumir(proceso, retenidas);
			}
		}
		proceso.estado = EstadoMigración.Completado;
		await new ProcesoDeMigracionGateway().actualizar({ id: proceso.id, estado: proceso.estado });
		return await resumir(proceso, retenidas);
	} catch (error) {
		if (!esCaidaDeBase(error)) throw error;
		// Con la base caída, el estado Pausado lo escribe el aplicador al reconciliar.
		if (pendienteDeRespaldo) await respaldarEnArchivo(pendienteDeRespaldo, OrigenRespaldo.Migración);
		return { id: proceso.id, pendienteDeReconciliacion: true, mensaje: ALERTA_DE_CONTINGENCIA };
	} finally {
		enCurso.delete(proceso.id);
	}
}

export async function iniciarMigracion({ archivo, nombreArchivo, administradorId }) {
	exigirArchivo(archivo);
	const nombre = exigirTexto(nombreArchivo, 'nombreArchivo');
	if (enCurso.size > 0) throw new ErrorDeServicio(409, 'Ya hay una migración en curso');

	const proceso = new ProcesoDeMigración({ fechaEjecución: hoy(), nombreArchivo: nombre, administrador: administradorId });
	const estructuraVálida = proceso.ejecutar(archivo);
	const historial = await enTransaccion(async () => {
		proceso.id = await new ProcesoDeMigracionGateway().insertar({
			fechaEjecución: proceso.fechaEjecución,
			estado: proceso.estado,
			nombreArchivo: nombre,
			administradorId,
			posicionActual: proceso.posiciónActual,
			registrosMigrados: proceso.registrosMigrados,
			duplicadosOmitidos: proceso.duplicadosOmitidos,
		});
		const historialId = await new HistorialDeMigracionGateway().insertar({ procesoMigracionId: proceso.id });
		return new HistorialDeMigración({ id: historialId, proceso });
	});
	if (!estructuraVálida) {
		throw new ErrorDeServicio(422, 'Falla estructural: el archivo está corrupto o su esquema es incompatible', 'archivo', {
			id: proceso.id,
			estado: proceso.estado,
		});
	}
	return procesar(proceso, historial, archivo);
}

async function cargarFila(id) {
	const fila = await new ProcesoDeMigracionGateway().buscarPorId(id);
	if (!fila) throw new ErrorDeServicio(404, 'La migración no existe');
	return fila;
}

async function cargarHistorial(proceso) {
	const fila = await new HistorialDeMigracionGateway().buscarPorProceso(proceso.id);
	const puntos = await new PuntoDeControlMigracionGateway().listarPorHistorial(fila.id);
	return new HistorialDeMigración({
		id: fila.id,
		proceso,
		puntosDeControl: puntos.map((punto) => new PuntoDeControlMigración(filaAPunto(punto))),
	});
}

export async function pausarMigracion(id) {
	try {
		return await enTransaccion(async () => {
			const proceso = procesoDesdeFila(await cargarFila(id));
			if (!proceso.pausar()) throw new ErrorDeServicio(409, 'Solo se puede pausar una migración en curso');
			await new ProcesoDeMigracionGateway().actualizar({ id, estado: proceso.estado });
			return { id, estado: proceso.estado, posición: proceso.posiciónActual };
		}, 'SERIALIZABLE');
	} catch (error) {
		if (error.code === CONFLICTO_DE_SERIALIZACION) throw new ErrorDeServicio(409, 'La migración cambió mientras se pausaba: intente de nuevo');
		throw error;
	}
}

/** Reanudar desde el último punto de control; un archivo con otra huella exige reiniciar desde cero. */
export async function reanudarMigracion(id, archivo) {
	exigirArchivo(archivo);
	const proceso = procesoDesdeFila(await cargarFila(id));
	const reanudable =
		proceso.estado === EstadoMigración.Pausado || (proceso.estado === EstadoMigración.EnProgreso && !enCurso.has(id));
	if (!reanudable) throw new ErrorDeServicio(409, 'Solo se puede reanudar una migración pausada o interrumpida');

	const historial = await cargarHistorial(proceso);
	const punto = historial.últimoPunto();
	const mismoArchivo = punto ? punto.huellaArchivo === huellaDe(archivo) : proceso.ejecutar(archivo);
	if (!mismoArchivo) {
		throw new ErrorDeServicio(409, 'El archivo cambió frente al punto de avance: reinicie la migración desde cero', 'archivo');
	}
	proceso.restaurarDesde(punto);
	await new ProcesoDeMigracionGateway().actualizar({ id, estado: proceso.estado });
	return procesar(proceso, historial, archivo);
}

/** Reporte de inconsistencias de migración: encabezado de la sesión (fecha, archivo, Administrador) y sus entradas. */
export async function obtenerReporte(id) {
	const fila = await cargarFila(id);
	const administrador = await new EmpleadoGateway().buscarPorId(fila.administradorId);
	const entradas = await new EntradaDeInconsistenciaGateway().listarPorProceso(id);
	return {
		id,
		fechaEjecución: fila.fechaEjecución,
		nombreArchivo: fila.nombreArchivo,
		administrador: administrador?.nombreCompleto ?? null,
		estado: fila.estado,
		registrosMigrados: fila.registrosMigrados,
		duplicadosOmitidos: fila.duplicadosOmitidos,
		entradas: await Promise.all(
			entradas.map(async (entrada) => ({
				...entrada,
				reglasIncumplidas: (await new ReglaIncumplidaGateway().listarPorEntrada(entrada.id)).map((regla) => regla.regla),
			})),
		),
	};
}

/** Respaldo de contingencia: si ya se reanudó, el bloque volvió a procesarse y el respaldo no aporta nada. */
export const aplicadoresDeRespaldoDeMigracion = Object.freeze({
	async [OrigenRespaldo.Migración](datos) {
		const fila = await new ProcesoDeMigracionGateway().buscarPorId(datos.procesoId);
		if (fila.posicionActual < datos.avance.posiciónActual) await guardarBloque(datos);
		const proceso = procesoDesdeFila(await new ProcesoDeMigracionGateway().buscarPorId(datos.procesoId));
		if (proceso.pausar()) await new ProcesoDeMigracionGateway().actualizar({ id: proceso.id, estado: proceso.estado });
	},
});

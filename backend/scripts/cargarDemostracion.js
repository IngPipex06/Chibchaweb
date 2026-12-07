// Carga datos de demostración. Necesita al primer administrador (Laura Martínez) y que no existan
// las cuentas, los dominios ni la facturación de la demostración; las demás cuentas no estorban.
// Todo pasa por la API, como lo haría un usuario; el SQL solo lleva fechas a meses anteriores.
//
// Uso, con la aplicación arrancada contra esa base: npm run cargar-demo
// La base se toma de DATABASE_URL; la API, de la variable API (por defecto http://localhost:PORT/api).
import { pool } from '../src/config/baseDeDatos.js';

const API = process.env.API ?? `http://localhost:${process.env.PORT ?? 3000}/api`;
const CLAVE = 'Clave12345';

const sql = (consulta) => pool.query(consulta);
const texto = (valor) => `'${String(valor).replaceAll("'", "''")}'`;

async function pedir(ruta, { método = 'GET', cuerpo, token, esperado = [200, 201, 204] } = {}) {
	const respuesta = await fetch(API + ruta, {
		method: método,
		headers: { ...(cuerpo ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
		body: cuerpo ? JSON.stringify(cuerpo) : undefined,
	});
	const datos = respuesta.status === 204 ? null : await respuesta.json().catch(() => null);
	if (!esperado.includes(respuesta.status)) throw new Error(`${método} ${ruta}: ${respuesta.status} ${JSON.stringify(datos)}`);
	return datos;
}
const sesión = async (correo) => (await pedir('/usuarios/sesion', { método: 'POST', cuerpo: { correo, contraseña: CLAVE } })).token;

// Meses: los tres anteriores al actual. El último queda sin cierre para probarlo a mano.
const mes = (desplazamiento) => {
	const hoy = new Date();
	return new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, 1).toLocaleDateString('sv-SE').slice(0, 7);
};
const MESES = [mes(-3), mes(-2), mes(-1)];
const día = (período, n) => `${período}-${String(n).padStart(2, '0')}`;
const siguienteMes = (período) => {
	const [a, m] = período.split('-').map(Number);
	return new Date(a, m, 1).toLocaleDateString('sv-SE').slice(0, 7);
};

// ---------- Personal ----------
const PERSONAL = [
	{ correo: 'andres.rojas@chibchaweb.co', nombreCompleto: 'Andrés Felipe Rojas Pardo', numeroDocumento: '1018456732', cargo: 'Administrador de clientes', tipo: 'Administrador', rol: 'Administrador de Clientes' },
	{ correo: 'camila.perez@chibchaweb.co', nombreCompleto: 'Camila Andrea Pérez Salazar', numeroDocumento: '1032478190', cargo: 'Administradora de canales', tipo: 'Administrador', rol: 'Administrador de Canales' },
	{ correo: 'julian.torres@chibchaweb.co', nombreCompleto: 'Julián David Torres Mejía', numeroDocumento: '1022387645', cargo: 'Técnico de soporte', tipo: 'TécnicoDeSoporte', nivelDeServicio: 'Nivel1' },
	{ correo: 'mariana.castro@chibchaweb.co', nombreCompleto: 'Mariana Castro Velandia', numeroDocumento: '1000987321', cargo: 'Técnica de soporte', tipo: 'TécnicoDeSoporte', nivelDeServicio: 'Nivel1' },
	{ correo: 'valentina.gomez@chibchaweb.co', nombreCompleto: 'Valentina Gómez Arango', numeroDocumento: '52874561', cargo: 'Técnica de soporte', tipo: 'TécnicoDeSoporte', nivelDeServicio: 'Nivel2' },
	{ correo: 'santiago.herrera@chibchaweb.co', nombreCompleto: 'Santiago Herrera Quintero', numeroDocumento: '80456123', cargo: 'Técnico de soporte', tipo: 'TécnicoDeSoporte', nivelDeServicio: 'Nivel3' },
];

// ---------- Distribuidores ----------
const DISTRIBUIDORES = [
	{ correo: 'contacto@dominiosandinos.co', razónSocial: 'Dominios Andinos S.A.S.', nit: '900123456', datosDeContacto: 'Carrera 7 # 71-21, Bogotá. Tel. 601 345 6789', tarjeta: ['Visa', '4012888888881881', '2029-08-31'] },
	{ correo: 'ventas@redcaribedigital.co', razónSocial: 'Red Caribe Digital S.A.S.', nit: '901234567', datosDeContacto: 'Calle 77 # 59-35, Barranquilla. Tel. 605 385 1200', tarjeta: ['Mastercard', '5105105105105100', '2028-11-30'] },
	{ correo: 'info@llanosweb.co', razónSocial: 'Llanos Web Ltda.', nit: '830045678', datosDeContacto: 'Calle 38 # 30A-12, Villavicencio. Tel. 608 662 4410', tarjeta: ['Diners', '30569309025904', '2027-05-31'] },
];

// ---------- Clientes ----------
const P = ['¿Cuál es el nombre de su primera mascota?', '¿En qué ciudad nació su madre?', '¿Cómo se llamaba su colegio de primaria?', '¿Cuál es el nombre de su mejor amigo de la infancia?'];
const CLIENTES = [
	{ correo: 'carlos.ramirez@panaderialaespiga.com', nombreCompleto: 'Carlos Alberto Ramírez Ortiz', tipoDocumento: 'CC', numeroDocumento: '79845123', teléfono: '3104567890', fechaNacimiento: '1978-03-14', tipoDePaquete: 'Chibcha-Plata', periodicidadDePago: 'Mensual', dirección: ['Calle 45 # 13-22', 'Bogotá', 'Cundinamarca', '110311'], pregunta: [P[0], 'Toby'], tarjeta: ['Visa', '4111111111111111', '2028-09-30'] },
	{ correo: 'diana.ospina@ospinaabogados.com.co', nombreCompleto: 'Diana Marcela Ospina Restrepo', tipoDocumento: 'CC', numeroDocumento: '43987654', teléfono: '3156789012', fechaNacimiento: '1985-07-02', tipoDePaquete: 'Chibcha-Oro', periodicidadDePago: 'Trimestral', dirección: ['Carrera 43A # 1-50, oficina 802', 'Medellín', 'Antioquia', '050021'], pregunta: [P[1], 'Rionegro'], tarjeta: ['Mastercard', '5555555555554444', '2029-02-28'] },
	{ correo: 'felipe.vargas@cafeteriaelportal.co', nombreCompleto: 'Felipe Vargas Londoño', tipoDocumento: 'CC', numeroDocumento: '1053789456', teléfono: '3009876543', fechaNacimiento: '1992-11-21', tipoDePaquete: 'Chibcha-Plata', periodicidadDePago: 'Mensual', dirección: ['Calle 23 # 21-41', 'Manizales', 'Caldas', '170001'], pregunta: [P[2], 'Colegio San Luis'], tarjeta: ['Visa', '4222222222222', '2027-12-31'] },
	{ correo: 'natalia.ruiz@estudiocreativo.co', nombreCompleto: 'Natalia Ruiz Bermúdez', tipoDocumento: 'CC', numeroDocumento: '1144056789', teléfono: '3187654321', fechaNacimiento: '1995-04-09', tipoDePaquete: 'Chibcha-Platino', periodicidadDePago: 'Anual', dirección: ['Avenida 6N # 25-60', 'Cali', 'Valle del Cauca', '760045'], pregunta: [P[3], 'Juliana'], tarjeta: ['Mastercard', '2223003122003222', '2030-06-30'] },
	{ correo: 'jorge.medina@ferreteriamedina.com', nombreCompleto: 'Jorge Enrique Medina Suárez', tipoDocumento: 'CC', numeroDocumento: '91234567', teléfono: '3012345678', fechaNacimiento: '1970-08-30', tipoDePaquete: 'Chibcha-Oro', periodicidadDePago: 'Mensual', dirección: ['Carrera 27 # 36-14', 'Bucaramanga', 'Santander', '680003'], pregunta: [P[0], 'Pelusa'], tarjeta: ['Diners', '36227206271667', '2028-03-31'] },
	{ correo: 'paula.restrepo@viajesrestrepo.co', nombreCompleto: 'Paula Restrepo Gaviria', tipoDocumento: 'CE', numeroDocumento: '654321', teléfono: '3201239876', fechaNacimiento: '1988-01-17', tipoDePaquete: 'Chibcha-Plata', periodicidadDePago: 'Semestral', dirección: ['Calle 10 # 4-23', 'Cartagena', 'Bolívar', '130001'], pregunta: [P[1], 'Caracas'], tarjeta: ['Visa', '4111111111111111', '2029-10-31'] },
	{ correo: 'luis.cardona@tiendanaturista.co', nombreCompleto: 'Luis Miguel Cardona Pineda', tipoDocumento: 'CC', numeroDocumento: '1088234567', teléfono: '3145678901', fechaNacimiento: '1990-06-12', tipoDePaquete: 'Chibcha-Plata', periodicidadDePago: 'Mensual', dirección: ['Carrera 8 # 19-35', 'Pereira', 'Risaralda', '660003'], pregunta: [P[2], 'Liceo Pino Verde'], tarjeta: ['Mastercard', '5555555555554444', '2028-07-31'] },
	{ correo: 'sophie.martin@lacasitafrancesa.co', nombreCompleto: 'Sophie Martin', tipoDocumento: 'Pasaporte', numeroDocumento: '19FR45821', teléfono: '3176543210', fechaNacimiento: '1983-09-25', tipoDePaquete: 'Chibcha-Oro', periodicidadDePago: 'Mensual', dirección: ['Calle 9 # 2-60', 'Villa de Leyva', 'Boyacá', '154001'], pregunta: [P[0], 'Minou'], tarjeta: ['Visa', '4012888888881881', '2027-04-30'] },
];

// Dominios por mes: [cliente, dominio, distribuidor o null, día del mes].
const DOMINIOS = {
	[MESES[0]]: [
		[0, 'panaderialaespiga.com', null, 3],
		[1, 'ospinaabogados.com.co', 0, 8],
		[2, 'cafeteriaelportal.co', 1, 12],
		[3, 'estudiocreativo.co', 0, 15],
		[4, 'ferreteriamedina.com', 2, 20],
	],
	[MESES[1]]: [
		[5, 'viajesrestrepo.co', 1, 2],
		[6, 'tiendanaturista.co', null, 9],
		[7, 'lacasitafrancesa.co', 0, 14],
		[3, 'portafolionataliaruiz.com', 0, 22],
		[1, 'consultoriojuridicoospina.com', 0, 27],
	],
	[MESES[2]]: [
		[0, 'pedidoslaespiga.com', 1, 4],
		[4, 'herramientasbucaramanga.com.co', 2, 11],
		[2, 'tostadoselportal.com', 1, 18],
		[7, 'hostallacasitafrancesa.com', 0, 25],
	],
};

// Antes de crear nada: lo que choca con la demostración se informa completo y no se toca la base.
async function exigirBaseLista() {
	const lista = (valores) => valores.map(texto).join(', ');
	const laura = await sql(`SELECT 1 FROM usuario WHERE "correo" = 'laura.martinez@chibchaweb.co'`);
	if (laura.rowCount === 0) throw new Error('Falta el primer administrador: cree a Laura Martínez con npm run crear-admin (ver el README).');
	const correos = [...PERSONAL, ...DISTRIBUIDORES, ...CLIENTES].map((c) => c.correo);
	const dominios = [...Object.values(DOMINIOS).flat().map(([, nombre]) => nombre), 'tourscartagenadeindias.com', 'productosnaturalespereira.co'];
	const { rows: existentes } = await sql(`
		SELECT "correo" AS valor FROM usuario WHERE "correo" IN (${lista(correos)})
		UNION ALL SELECT 'documento ' || "numeroDocumento" FROM cliente WHERE "numeroDocumento" IN (${lista(CLIENTES.map((c) => c.numeroDocumento))})
		UNION ALL SELECT 'documento ' || "numeroDocumento" FROM empleado WHERE "tipoDocumento" = 'CC' AND "numeroDocumento" IN (${lista(PERSONAL.map((e) => e.numeroDocumento))})
		UNION ALL SELECT 'NIT ' || "nit" FROM distribuidor WHERE "nit" IN (${lista(DISTRIBUIDORES.map((d) => d.nit))})
		UNION ALL SELECT 'dominio ' || "nombre" FROM dominio WHERE "nombre" IN (${lista(dominios)})
		UNION ALL SELECT 'facturas de ' || "período" FROM factura WHERE "período" IN (${lista(MESES)}) GROUP BY "período"
		UNION ALL SELECT 'cierre de ' || "período" FROM cierre_mensual WHERE "período" IN (${lista(MESES)})`);
	if (existentes.length > 0) {
		throw new Error(`Ya existen datos de la demostración, no se cargó nada:\n  ${existentes.map((f) => f.valor).join('\n  ')}\nBorre esos datos o recree la base (docker compose down -v) y vuelva a intentarlo.`);
	}
}

async function principal() {
	console.log(`API ${API}, meses ${MESES.join(', ')}`);
	await exigirBaseLista();

	// 1. Personal. El primer administrador lo crea el script del backend (npm run crear-admin) antes de esto.
	const tPersonal = await sesión('laura.martinez@chibchaweb.co');
	for (const e of PERSONAL) {
		await pedir('/perfiles/personal', { método: 'POST', token: tPersonal, cuerpo: { ...e, contraseña: CLAVE, tipoDocumento: 'CC', teléfono: '3001112233' } });
	}
	const tClientes = await sesión('andres.rojas@chibchaweb.co');
	const tCanales = await sesión('camila.perez@chibchaweb.co');

	// 2. Distribuidores, con su tarjeta en el área de pagos.
	for (const d of DISTRIBUIDORES) {
		const { tarjeta, ...datos } = d;
		const creado = await pedir('/perfiles/distribuidores', { método: 'POST', token: tCanales, cuerpo: { ...datos, contraseña: CLAVE } });
		d.id = creado.id;
		d.token = await sesión(d.correo);
		const [franquicia, numero, fechaExpiración] = tarjeta;
		await pedir('/pagos/medios', { método: 'POST', token: d.token, cuerpo: { franquicia, numero, fechaExpiración, códigoDeSeguridad: '123' } });
	}

	// 3. Clientes: autorregistro, como en la página de registro.
	for (const c of CLIENTES) {
		const [calle, ciudad, departamentoOPaís, códigoPostal] = c.dirección;
		const [franquicia, numero, fechaExpiración] = c.tarjeta;
		const creado = await pedir('/usuarios/registro', {
			método: 'POST',
			cuerpo: {
				...c,
				contraseña: CLAVE,
				preguntaSeguridad: c.pregunta[0],
				respuestaSeguridad: c.pregunta[1],
				dirección: { calle, ciudad, departamentoOPaís, códigoPostal },
				tarjeta: { franquicia, numero, fechaExpiración, códigoDeSeguridad: '123' },
			},
		});
		c.id = creado.id;
		c.token = await sesión(c.correo);
	}
	// Una segunda tarjeta para Diana Ospina.
	await pedir('/pagos/medios', { método: 'POST', token: CLIENTES[1].token, cuerpo: { franquicia: 'Visa', numero: '4222222222222', fechaExpiración: '2030-01-31', códigoDeSeguridad: '123' } });

	// 4. Por cada mes: dominios, facturas, cobros y, salvo el último, cierre.
	for (const período of MESES) {
		for (const [ci, nombre, di, n] of DOMINIOS[período]) {
			const cliente = CLIENTES[ci];
			const s = await pedir('/solicitudes', { método: 'POST', token: cliente.token, cuerpo: { nombreDominioSolicitado: nombre, distribuidorId: di === null ? undefined : DISTRIBUIDORES[di].id } });
			await pedir(`/solicitudes/${s.id}/envio`, { método: 'POST', token: cliente.token });
			await sql(`UPDATE solicitud_de_dominio SET "fechaSolicitud" = ${texto(día(período, Math.max(1, n - 1)))} WHERE "id" = ${texto(s.id)};
				UPDATE dominio SET "fechaRegistro" = ${texto(día(período, n))},
					"fechaAsignación" = CASE WHEN "distribuidorId" IS NULL THEN NULL ELSE ${texto(día(período, n))}::date END
				WHERE "nombre" = ${texto(nombre)};`);
		}
		const titulares = await pedir(`/facturacion/titulares?período=${período}`, { token: tClientes, esperado: [200, 404] });
		for (const t of titulares ?? []) {
			await pedir('/facturacion/facturas', { método: 'POST', token: tClientes, cuerpo: { titularId: t.id, período } });
		}
		await pedir('/pagos/cobros', { método: 'POST', token: tClientes });
		const emisión = día(siguienteMes(período), 1);
		await sql(`UPDATE factura SET "fechaEmisión" = ${texto(emisión)}, "fechaVencimiento" = ${texto(emisión)}::date + 30 WHERE "período" = ${texto(período)};
			UPDATE comprobante_de_pago c SET "fecha" = f."fechaEmisión" + 2 FROM factura f WHERE c."facturaId" = f."id" AND f."período" = ${texto(período)};`);
		if (período !== MESES[2]) {
			await pedir('/facturacion/cierres', { método: 'POST', token: tCanales, cuerpo: { período } });
			const ejecución = día(siguienteMes(período), 3);
			await sql(`UPDATE cierre_mensual SET "fechaEjecución" = ${texto(ejecución)} WHERE "período" = ${texto(período)};
				UPDATE cheque h SET "fechaGeneración" = ${texto(ejecución)} FROM comision c WHERE h."comisionId" = c."id" AND c."período" = ${texto(período)};`);
		}
	}

	// 5. Solicitudes de este mes que quedan Generadas, sin enviar.
	await pedir('/solicitudes', { método: 'POST', token: CLIENTES[5].token, cuerpo: { nombreDominioSolicitado: 'tourscartagenadeindias.com', distribuidorId: DISTRIBUIDORES[1].id } });
	await pedir('/solicitudes', { método: 'POST', token: CLIENTES[6].token, cuerpo: { nombreDominioSolicitado: 'productosnaturalespereira.co' } });

	// 6. Tickets.
	const técnicos = Object.fromEntries(await Promise.all(['julian.torres', 'valentina.gomez', 'santiago.herrera'].map(async (n) => [n, await sesión(`${n}@chibchaweb.co`)])));
	const sitio = async (c, nombre) => (await pedir('/soporte/sitios', { token: c.token })).find((d) => d.nombre === nombre).id;
	const ticket = async (ci, nombre, prioridad, descripción) =>
		(await pedir('/soporte/tickets', { método: 'POST', token: CLIENTES[ci].token, cuerpo: { dominioId: await sitio(CLIENTES[ci], nombre), prioridad, descripción } })).id;
	const atender = async (token, id, ruta, cuerpo, método = 'POST') => {
		await pedir(`/soporte/tickets/${id}/toma`, { método: 'POST', token, esperado: [200, 409] });
		return pedir(`/soporte/tickets/${id}/${ruta}`, { método, token, cuerpo });
	};

	// Resueltos en el último mes cerrado: se llevan a esas fechas.
	const r1 = await ticket(0, 'panaderialaespiga.com', 'Media', 'El formulario de pedidos de la página no envía los correos de confirmación.');
	await atender(técnicos['julian.torres'], r1, 'resolucion', { solución: 'Se corrigió la configuración del servidor de correo saliente del sitio; los pedidos vuelven a enviar confirmación.' });
	const r2 = await ticket(1, 'ospinaabogados.com.co', 'Alta', 'El sitio muestra un aviso de certificado vencido y los clientes no pueden entrar.');
	await atender(técnicos['julian.torres'], r2, 'escalamiento', { motivo: 'Requiere renovar el certificado en el servidor; no tengo acceso desde Nivel 1.' });
	await atender(técnicos['valentina.gomez'], r2, 'resolucion', { solución: 'Se renovó el certificado SSL y se activó la renovación automática.' });
	for (const [id, n] of [[r1, 6], [r2, 13]]) {
		const fecha = `${día(MESES[2], n)} 09:30`;
		await sql(`UPDATE ticket SET "fechaCreación" = ${texto(fecha)}, "fechaInicioSLA" = ${texto(fecha)}, "fechaToma" = ${texto(fecha)}::timestamp + interval '40 minutes' WHERE "id" = ${texto(id)};`);
	}

	// Abiertos hoy, en distintos niveles y prioridades.
	await ticket(2, 'cafeteriaelportal.co', 'Baja', 'Quisiera cambiar el logo que aparece en la pestaña del navegador.');
	await ticket(3, 'estudiocreativo.co', 'Media', 'Las imágenes del portafolio cargan muy lento desde el celular.');
	const enCurso = await ticket(4, 'ferreteriamedina.com', 'Alta', 'La tienda en línea no deja finalizar compras: el botón de pagar no responde.');
	await atender(técnicos['julian.torres'], enCurso, 'nota', { nota: 'Revisando el registro de errores del carrito; parece un conflicto con el complemento de pagos.' }, 'PUT');
	const escalado = await ticket(7, 'lacasitafrancesa.co', 'Media', 'Desde ayer el sitio sale en blanco en algunas páginas.');
	await atender(técnicos['julian.torres'], escalado, 'escalamiento', { motivo: 'Error interno del servidor al cargar las páginas de reservas.' });
	const nivel3 = await ticket(6, 'tiendanaturista.co', 'Alta', 'Hay registros extraños en la base de datos del sitio; creemos que hubo un acceso no autorizado.');
	await atender(técnicos['julian.torres'], nivel3, 'escalamiento', { motivo: 'Posible incidente de seguridad.' });
	await atender(técnicos['valentina.gomez'], nivel3, 'escalamiento', { motivo: 'Requiere análisis forense del servidor.' });

	// 7. Un distribuidor inhabilitado, para probar Habilitar.
	await pedir(`/perfiles/distribuidores/${DISTRIBUIDORES[2].id}/inhabilitar`, { método: 'POST', token: tCanales });

	console.log('Listo.');
}

try {
	await principal();
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
} finally {
	await pool.end();
}

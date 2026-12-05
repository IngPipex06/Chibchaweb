import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../../../src/config/baseDeDatos.js';
import { iniciar, nuevoCliente, nuevoTécnico, pedir, terminar, único } from '../ayudante.js';

let cliente;
let sitio;
let nivel1;
let nivel2;

before(async () => {
	await iniciar();
	cliente = await nuevoCliente();
	const { cuerpo } = await pedir('/solicitudes', {
		método: 'POST',
		cuerpo: { nombreDominioSolicitado: `soporte-${único()}.com` },
		token: cliente.token,
	});
	await pedir(`/solicitudes/${cuerpo.id}/envio`, { método: 'POST', token: cliente.token });
	[sitio] = (await pedir('/soporte/sitios', { token: cliente.token })).cuerpo;
	nivel1 = await nuevoTécnico('Nivel1');
	nivel2 = await nuevoTécnico('Nivel2');
});
after(terminar);

const abrir = (prioridad) =>
	pedir('/soporte/tickets', {
		método: 'POST',
		cuerpo: { dominioId: sitio.id, descripción: 'El sitio no carga', prioridad },
		token: cliente.token,
	});

test('el cliente abre un ticket sobre su sitio y lo ve en su lista', async () => {
	const ticket = await abrir('Media');
	assert.equal(ticket.estado, 201);
	assert.equal(ticket.cuerpo.estado, 'Abierto');
	assert.equal(ticket.cuerpo.nivelActual, 'Nivel1');
	assert.equal(ticket.cuerpo.dominio, sitio.nombre);
	assert.ok((await pedir('/soporte/tickets', { token: cliente.token })).cuerpo.some((fila) => fila.id === ticket.cuerpo.id));

	const ajeno = await nuevoCliente();
	const otroSitio = await pedir('/soporte/tickets', {
		método: 'POST',
		cuerpo: { dominioId: sitio.id, descripción: 'x', prioridad: 'Baja' },
		token: ajeno.token,
	});
	assert.equal(otroSitio.estado, 404);
	assert.equal((await pedir('/soporte/tablero', { token: cliente.token })).estado, 403);
});

test('tomar, anotar, escalar a Nivel 2 y resolver', async () => {
	const { cuerpo: ticket } = await abrir('Baja');
	const tablero = await pedir('/soporte/tablero?prioridad=Baja', { token: nivel1.token });
	assert.ok(tablero.cuerpo.some((fila) => fila.id === ticket.id));
	assert.equal((await pedir(`/soporte/tickets/${ticket.id}/toma`, { método: 'POST', token: nivel2.token })).estado, 403);

	const tomado = await pedir(`/soporte/tickets/${ticket.id}/toma`, { método: 'POST', token: nivel1.token });
	assert.equal(tomado.cuerpo.estado, 'EnProgreso');
	const nota = await pedir(`/soporte/tickets/${ticket.id}/nota`, { método: 'PUT', cuerpo: { nota: 'Revisando DNS' }, token: nivel1.token });
	assert.equal(nota.cuerpo.notaDeAvance, 'Revisando DNS');

	const escalado = await pedir(`/soporte/tickets/${ticket.id}/escalamiento`, {
		método: 'POST',
		cuerpo: { motivo: 'Requiere acceso al servidor' },
		token: nivel1.token,
	});
	assert.equal(escalado.cuerpo.nivelActual, 'Nivel2');
	assert.equal(escalado.cuerpo.estado, 'Abierto');

	await pedir(`/soporte/tickets/${ticket.id}/toma`, { método: 'POST', token: nivel2.token });
	const resuelto = await pedir(`/soporte/tickets/${ticket.id}/resolucion`, {
		método: 'POST',
		cuerpo: { solución: 'Se reinició el servicio' },
		token: nivel2.token,
	});
	assert.equal(resuelto.estado, 200);
	assert.equal(resuelto.cuerpo.estado, 'Resuelto');
	assert.ok(resuelto.cuerpo.notificación);
	const otraVez = await pedir(`/soporte/tickets/${ticket.id}/resolucion`, { método: 'POST', cuerpo: { solución: 'x' }, token: nivel2.token });
	assert.equal(otraVez.estado, 409);
});

test('al acceder al tablero se escalan las solicitudes vencidas', async () => {
	const { cuerpo: ticket } = await abrir('Alta');
	const haceTresHoras = new Date(Date.now() - 3 * 60 * 60 * 1000);
	await pool.query('UPDATE ticket SET "fechaInicioSLA" = $2 WHERE "id" = $1', [ticket.id, haceTresHoras]);

	const tablero1 = await pedir('/soporte/tablero', { token: nivel1.token });
	assert.ok(!tablero1.cuerpo.some((fila) => fila.id === ticket.id));
	const tablero2 = await pedir('/soporte/tablero?estado=Rezagado-SLAVencido', { token: nivel2.token });
	const escalado = tablero2.cuerpo.find((fila) => fila.id === ticket.id);
	assert.equal(escalado.nivelActual, 'Nivel2');
	assert.equal(escalado.estado, 'Rezagado-SLAVencido');
});

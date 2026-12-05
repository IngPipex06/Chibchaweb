import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../../../src/config/baseDeDatos.js';
import { datosDeCliente, documentoÚnico, iniciar, iniciarSesión, nuevoAdministrador, pedir, terminar, único } from '../ayudante.js';

let token;

before(async () => {
	await iniciar();
	({ token } = await nuevoAdministrador('Administrador de Clientes'));
});
after(terminar);

test('crear, consultar, editar, inhabilitar y reactivar un cliente', async () => {
	const datos = datosDeCliente();
	const creado = await pedir('/perfiles/clientes', { método: 'POST', cuerpo: datos, token });
	assert.equal(creado.estado, 201);
	const { id } = creado.cuerpo;

	const lista = await pedir(`/perfiles/clientes?buscar=${datos.numeroDocumento}`, { token });
	assert.equal(lista.estado, 200);
	assert.ok(lista.cuerpo.some((cliente) => cliente.id === id));

	const editado = await pedir(`/perfiles/clientes/${id}`, {
		método: 'PUT',
		cuerpo: { ...datos, nombreCompleto: 'Nombre Editado', tipoDePaquete: 'Chibcha-Oro' },
		token,
	});
	assert.equal(editado.estado, 200);
	assert.equal(editado.cuerpo.nombreCompleto, 'Nombre Editado');
	assert.equal(editado.cuerpo.tipoDePaquete, 'Chibcha-Oro');

	assert.equal((await pedir(`/perfiles/clientes/${id}/inhabilitar`, { método: 'POST', token })).estado, 204);
	const inhabilitado = await pedir(`/perfiles/clientes/${id}`, { token });
	assert.equal(inhabilitado.cuerpo.estado, 'Inhabilitado');
	const sesión = await pedir('/usuarios/sesion', { método: 'POST', cuerpo: { correo: datos.correo, contraseña: datos.contraseña } });
	assert.equal(sesión.estado, 403);

	assert.equal((await pedir(`/perfiles/clientes/${id}/reactivar`, { método: 'POST', token })).estado, 204);
	await iniciarSesión(datos.correo);
});

test('un cliente que no existe da 404 y un correo repetido 409', async () => {
	assert.equal((await pedir('/perfiles/clientes/00000000-0000-0000-0000-000000000000', { token })).estado, 404);
	const datos = datosDeCliente();
	await pedir('/perfiles/clientes', { método: 'POST', cuerpo: datos, token });
	const repetido = await pedir('/perfiles/clientes', { método: 'POST', cuerpo: datosDeCliente({ correo: datos.correo }), token });
	assert.equal(repetido.estado, 409);
	assert.equal(repetido.cuerpo.campo, 'correo');
});

test('el tipo de documento es de la lista, y al editar se conserva el valor guardado', async () => {
	const fuera = await pedir('/perfiles/clientes', { método: 'POST', cuerpo: datosDeCliente({ tipoDocumento: 'Licencia' }), token });
	assert.equal(fuera.estado, 400);
	assert.equal(fuera.cuerpo.campo, 'tipoDocumento');

	const datos = datosDeCliente({ tipoDocumento: 'Pasaporte', numeroDocumento: `AB${documentoÚnico().slice(0, 7)}` });
	const { id } = (await pedir('/perfiles/clientes', { método: 'POST', cuerpo: datos, token })).cuerpo;
	await pool.query(`UPDATE cliente SET "tipoDocumento" = 'Legado' WHERE "id" = $1`, [id]);
	const conservado = await pedir(`/perfiles/clientes/${id}`, { método: 'PUT', cuerpo: { ...datos, tipoDocumento: 'Legado' }, token });
	assert.equal(conservado.estado, 200);
	const otro = await pedir(`/perfiles/clientes/${id}`, { método: 'PUT', cuerpo: { ...datos, tipoDocumento: 'Licencia' }, token });
	assert.equal(otro.estado, 400);
});

test('recuperar contraseña con un correo no registrado', async () => {
	const r = await pedir('/usuarios/recuperacion/pregunta', { método: 'POST', cuerpo: { correo: `${único()}@prueba.com` } });
	assert.equal(r.estado, 404);
	assert.match(JSON.stringify(r.cuerpo), /no está registrado/);
});

test('el registro exige una pregunta de la lista y el código de seguridad de la tarjeta', async () => {
	const pregunta = await pedir('/usuarios/registro', { método: 'POST', cuerpo: datosDeCliente({ preguntaSeguridad: '¿Color favorito?' }) });
	assert.equal(pregunta.estado, 400);
	assert.equal(pregunta.cuerpo.campo, 'preguntaSeguridad');
	const sinCódigo = datosDeCliente();
	sinCódigo.tarjeta = { ...sinCódigo.tarjeta, códigoDeSeguridad: undefined };
	const r = await pedir('/usuarios/registro', { método: 'POST', cuerpo: sinCódigo });
	assert.equal(r.estado, 400);
	assert.equal(r.cuerpo.campo, 'tarjeta');
});

test('el número de documento sigue la regla de su tipo', async () => {
	const casos = [
		['CC', '12345', 400],
		['CC', '12345678AB', 400],
		['CE', '12345678901', 400],
		['Pasaporte', 'AB-12345', 400],
		['CC', documentoÚnico().slice(0, 8), 201],
		['Pasaporte', `ab${documentoÚnico().slice(0, 7)}`, 201],
	];
	for (const [tipoDocumento, numeroDocumento, estado] of casos) {
		const r = await pedir('/perfiles/clientes', { método: 'POST', cuerpo: datosDeCliente({ tipoDocumento, numeroDocumento }), token });
		assert.equal(r.estado, estado, `${tipoDocumento} ${numeroDocumento}`);
		if (estado === 400) assert.equal(r.cuerpo.campo, 'numeroDocumento');
		if (tipoDocumento === 'Pasaporte' && estado === 201) assert.equal(r.cuerpo.numeroDocumento, numeroDocumento.toUpperCase());
	}
});

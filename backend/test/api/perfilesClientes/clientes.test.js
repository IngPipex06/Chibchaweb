import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { datosDeCliente, iniciar, iniciarSesión, nuevoAdministrador, pedir, terminar } from '../ayudante.js';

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

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { iniciar, nuevoAdministrador, pedir, terminar } from '../ayudante.js';

before(iniciar);
after(terminar);

test('la fachada del Administrador muestra solo las gestiones de su rol', async () => {
	const casos = [
		['Administrador de Clientes', ['clientes']],
		['Administrador de Personal', ['personal']],
		['Administrador de Canales', ['distribuidores']],
	];
	for (const [rol, gestiones] of casos) {
		const { token } = await nuevoAdministrador(rol);
		const { estado, cuerpo } = await pedir('/perfiles/gestiones', { token });
		assert.equal(estado, 200);
		assert.deepEqual(cuerpo, gestiones);
	}
});

test('cada gestión exige su permiso e ids que no son UUID dan 404', async () => {
	const { token } = await nuevoAdministrador('Administrador de Clientes');
	assert.equal((await pedir('/perfiles/personal', { token })).estado, 403);
	assert.equal((await pedir('/perfiles/distribuidores', { token })).estado, 403);
	assert.equal((await pedir('/perfiles/clientes/no-es-uuid', { token })).estado, 404);
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { CONTRASEÑA, documentoÚnico, iniciar, iniciarSesión, nuevoAdministrador, pedir, terminar, único } from '../ayudante.js';

let administrador;

before(async () => {
	await iniciar();
	administrador = await nuevoAdministrador('Administrador de Personal');
});
after(terminar);

const datosDeEmpleado = (cambios) => {
	const clave = único();
	return {
		correo: `${clave}@personal.com`,
		contraseña: CONTRASEÑA,
		nombreCompleto: 'Empleado de Prueba',
		tipoDocumento: 'CC',
		numeroDocumento: documentoÚnico(),
		...cambios,
	};
};

test('alta de técnico con nivel y de administrador con rol de administración', async () => {
	const técnico = await pedir('/perfiles/personal', {
		método: 'POST',
		cuerpo: datosDeEmpleado({ tipo: 'TécnicoDeSoporte', nivelDeServicio: 'Nivel2' }),
		token: administrador.token,
	});
	assert.equal(técnico.estado, 201);
	assert.equal(técnico.cuerpo.nivelDeServicio, 'Nivel2');

	const datos = datosDeEmpleado({ tipo: 'Administrador', rol: 'Administrador de Canales' });
	const otro = await pedir('/perfiles/personal', { método: 'POST', cuerpo: datos, token: administrador.token });
	assert.equal(otro.estado, 201);
	const { perfil } = await iniciarSesión(datos.correo);
	assert.equal(perfil.rol, 'Administrador de Canales');

	const rolAjeno = await pedir('/perfiles/personal', {
		método: 'POST',
		cuerpo: datosDeEmpleado({ tipo: 'Administrador', rol: 'Cliente' }),
		token: administrador.token,
	});
	assert.equal(rolAjeno.estado, 400);
	assert.equal(rolAjeno.cuerpo.campo, 'rol');
});

test('editar un empleado e inhabilitarlo; nadie se inhabilita a sí mismo', async () => {
	const datos = datosDeEmpleado({ tipo: 'TécnicoDeSoporte', nivelDeServicio: 'Nivel1' });
	const { cuerpo } = await pedir('/perfiles/personal', { método: 'POST', cuerpo: datos, token: administrador.token });
	const editado = await pedir(`/perfiles/personal/${cuerpo.id}`, {
		método: 'PUT',
		cuerpo: { ...datos, cargo: 'Soporte', nivelDeServicio: 'Nivel3' },
		token: administrador.token,
	});
	assert.equal(editado.estado, 200);
	assert.equal(editado.cuerpo.cargo, 'Soporte');
	assert.equal(editado.cuerpo.nivelDeServicio, 'Nivel3');

	const inhabilitar = await pedir(`/perfiles/personal/${cuerpo.id}/inhabilitar`, { método: 'POST', token: administrador.token });
	assert.equal(inhabilitar.estado, 204);
	const reactivar = await pedir(`/perfiles/personal/${cuerpo.id}/reactivar`, { método: 'POST', token: administrador.token });
	assert.equal(reactivar.estado, 204);
	assert.equal((await pedir(`/perfiles/personal/${cuerpo.id}`, { token: administrador.token })).cuerpo.estado, 'Activo');

	const propio = await pedir(`/perfiles/personal/${administrador.id}/inhabilitar`, { método: 'POST', token: administrador.token });
	assert.equal(propio.estado, 409);
});

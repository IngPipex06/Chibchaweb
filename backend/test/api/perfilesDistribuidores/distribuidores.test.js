import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { CONTRASEÑA, iniciar, iniciarSesión, nuevoAdministrador, pedir, terminar, único } from '../ayudante.js';

let token;

before(async () => {
	await iniciar();
	({ token } = await nuevoAdministrador('Administrador de Canales'));
});
after(terminar);

const datosDeDistribuidor = () => {
	const clave = único();
	return { correo: `${clave}@canal.com`, contraseña: CONTRASEÑA, razónSocial: `Canal ${clave}`, nit: clave };
};

test('un distribuidor nace Básico con la comisión del 10 % y entra a su área de pagos', async () => {
	const datos = datosDeDistribuidor();
	const creado = await pedir('/perfiles/distribuidores', { método: 'POST', cuerpo: datos, token });
	assert.equal(creado.estado, 201);
	assert.equal(creado.cuerpo.categoría, 'Básico');
	assert.equal(Number(creado.cuerpo.comisiónAplicable), 10);

	const { token: delDistribuidor, perfil } = await iniciarSesión(datos.correo);
	assert.equal(perfil.tipo, 'Distribuidor');
	assert.equal((await pedir('/pagos', { token: delDistribuidor })).estado, 200);
	assert.equal((await pedir('/solicitudes', { token: delDistribuidor })).estado, 403);
});

test('editar e inhabilitar un distribuidor; el NIT repetido da 409', async () => {
	const datos = datosDeDistribuidor();
	const { cuerpo } = await pedir('/perfiles/distribuidores', { método: 'POST', cuerpo: datos, token });
	const editado = await pedir(`/perfiles/distribuidores/${cuerpo.id}`, {
		método: 'PUT',
		cuerpo: { ...datos, razónSocial: 'Canal Editado' },
		token,
	});
	assert.equal(editado.estado, 200);
	assert.equal(editado.cuerpo.razónSocial, 'Canal Editado');
	assert.equal((await pedir(`/perfiles/distribuidores/${cuerpo.id}/inhabilitar`, { método: 'POST', token })).estado, 204);
	assert.equal((await pedir(`/perfiles/distribuidores/${cuerpo.id}`, { token })).cuerpo.estado, 'Inhabilitado');
	assert.equal((await pedir(`/perfiles/distribuidores/${cuerpo.id}/reactivar`, { método: 'POST', token })).estado, 204);
	assert.equal((await pedir(`/perfiles/distribuidores/${cuerpo.id}`, { token })).cuerpo.estado, 'Activo');

	const repetido = await pedir('/perfiles/distribuidores', {
		método: 'POST',
		cuerpo: { ...datosDeDistribuidor(), nit: datos.nit },
		token,
	});
	assert.equal(repetido.estado, 409);
	assert.equal(repetido.cuerpo.campo, 'nit');
});

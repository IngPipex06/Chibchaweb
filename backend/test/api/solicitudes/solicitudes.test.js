import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { CONTRASEÑA, iniciar, nuevoAdministrador, nuevoCliente, pedir, terminar, único } from '../ayudante.js';

before(iniciar);
after(terminar);

test('solicitar dominio genera el XML, se exporta y al enviarlo nace el dominio', async () => {
	const { token } = await nuevoCliente();
	const canales = await nuevoAdministrador('Administrador de Canales');
	const clave = único();
	const { cuerpo: distribuidor } = await pedir('/perfiles/distribuidores', {
		método: 'POST',
		cuerpo: { correo: `${clave}@canal.com`, contraseña: CONTRASEÑA, razónSocial: `Canal ${clave}`, nit: clave },
		token: canales.token,
	});
	const activos = await pedir('/solicitudes/distribuidores', { token });
	assert.ok(activos.cuerpo.some((fila) => fila.id === distribuidor.id));

	const nombre = `sitio-${clave}.com.co`;
	const solicitud = await pedir('/solicitudes', {
		método: 'POST',
		cuerpo: { nombreDominioSolicitado: nombre, distribuidorId: distribuidor.id },
		token,
	});
	assert.equal(solicitud.estado, 201);
	assert.equal(solicitud.cuerpo.extension, '.com.co');
	assert.equal(solicitud.cuerpo.estado, 'Generada');

	const xml = await pedir(`/solicitudes/${solicitud.cuerpo.id}/xml`, { token });
	assert.equal(xml.estado, 200);
	assert.match(xml.cuerpo, /^<\?xml/);
	assert.match(xml.cuerpo, new RegExp(`<nombre>${nombre}</nombre>`));

	const envío = await pedir(`/solicitudes/${solicitud.cuerpo.id}/envio`, { método: 'POST', token });
	assert.equal(envío.estado, 200);
	assert.equal(envío.cuerpo.estado, 'Enviada');
	assert.ok(envío.cuerpo.dominioId);
	assert.equal((await pedir(`/solicitudes/${solicitud.cuerpo.id}/envio`, { método: 'POST', token })).estado, 409);

	const ocupado = await pedir('/solicitudes', { método: 'POST', cuerpo: { nombreDominioSolicitado: nombre }, token });
	assert.equal(ocupado.estado, 409);
	assert.equal((await pedir('/soporte/sitios', { token })).cuerpo.length, 1);
});

test('dominio mal escrito da 400 y la solicitud de otro cliente 404', async () => {
	const { token } = await nuevoCliente();
	const malo = await pedir('/solicitudes', { método: 'POST', cuerpo: { nombreDominioSolicitado: 'sin punto' }, token });
	assert.equal(malo.estado, 400);

	const { cuerpo } = await pedir('/solicitudes', { método: 'POST', cuerpo: { nombreDominioSolicitado: `otro-${único()}.co` }, token });
	const ajeno = await nuevoCliente();
	assert.equal((await pedir(`/solicitudes/${cuerpo.id}`, { token: ajeno.token })).estado, 404);
	assert.equal((await pedir('/solicitudes', { token })).cuerpo.length, 1);
});

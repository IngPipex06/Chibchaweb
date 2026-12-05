import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../../../src/config/baseDeDatos.js';
import { CONTRASEÑA, datosDeCliente, iniciar, iniciarSesión, nuevoAdministrador, pedir, terminar } from '../ayudante.js';

before(iniciar);
after(terminar);

test('registrarse crea un Cliente con hashes, dirección y tarjeta enmascarada', async () => {
	const datos = datosDeCliente();
	const { estado, cuerpo } = await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });
	assert.equal(estado, 201);
	assert.equal(cuerpo.nombreCompleto, datos.nombreCompleto);
	assert.equal(cuerpo.mediosDePago.length, 1);
	assert.doesNotMatch(JSON.stringify(cuerpo), /4111111111111111/);

	const { rows } = await pool.query('SELECT * FROM usuario WHERE "correo" = $1', [datos.correo]);
	assert.match(rows[0].contraseña, /^\$2b\$12\$/);
	assert.match(rows[0].respuestaSeguridad, /^\$2b\$12\$/);
});

test('registrarse rechaza correo o documento repetidos y datos inválidos', async () => {
	const datos = datosDeCliente();
	await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });

	const correo = await pedir('/usuarios/registro', { método: 'POST', cuerpo: datosDeCliente({ correo: datos.correo }) });
	assert.equal(correo.estado, 409);
	assert.equal(correo.cuerpo.campo, 'correo');

	const documento = await pedir('/usuarios/registro', {
		método: 'POST',
		cuerpo: datosDeCliente({ numeroDocumento: datos.numeroDocumento }),
	});
	assert.equal(documento.estado, 409);
	assert.equal(documento.cuerpo.campo, 'numeroDocumento');

	const paquete = await pedir('/usuarios/registro', { método: 'POST', cuerpo: datosDeCliente({ tipoDePaquete: 'Bronce' }) });
	assert.equal(paquete.estado, 400);
	assert.equal(paquete.cuerpo.campo, 'tipoDePaquete');
});

test('iniciar sesión devuelve token y perfil; credenciales malas dan 401', async () => {
	const datos = datosDeCliente();
	await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });

	const { token, perfil } = await iniciarSesión(datos.correo);
	assert.ok(token);
	assert.equal(perfil.tipo, 'Cliente');
	assert.ok(perfil.permisos.includes('SolicitarDominio'));

	const mala = await pedir('/usuarios/sesion', { método: 'POST', cuerpo: { correo: datos.correo, contraseña: 'otra-clave' } });
	assert.equal(mala.estado, 401);

	const perfilDeSesión = await pedir('/usuarios/perfil', { token });
	assert.equal(perfilDeSesión.estado, 200);
	assert.equal(perfilDeSesión.cuerpo.correo, datos.correo);
	assert.equal((await pedir('/usuarios/perfil')).estado, 401);
	assert.equal((await pedir('/usuarios/perfil', { token: 'no-es-token' })).estado, 401);
});

test('recuperar contraseña con la pregunta de seguridad', async () => {
	const datos = datosDeCliente();
	await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });

	const pregunta = await pedir('/usuarios/recuperacion/pregunta', { método: 'POST', cuerpo: { correo: datos.correo } });
	assert.equal(pregunta.estado, 200);
	assert.equal(pregunta.cuerpo.pregunta, datos.preguntaSeguridad);

	const errada = await pedir('/usuarios/recuperacion', {
		método: 'POST',
		cuerpo: { correo: datos.correo, respuesta: 'Otra', nuevaContraseña: 'nueva-clave-1' },
	});
	assert.equal(errada.estado, 401);

	const correcta = await pedir('/usuarios/recuperacion', {
		método: 'POST',
		cuerpo: { correo: datos.correo, respuesta: datos.respuestaSeguridad, nuevaContraseña: 'nueva-clave-1' },
	});
	assert.equal(correcta.estado, 204);
	await iniciarSesión(datos.correo, 'nueva-clave-1');
	const vieja = await pedir('/usuarios/sesion', { método: 'POST', cuerpo: { correo: datos.correo, contraseña: CONTRASEÑA } });
	assert.equal(vieja.estado, 401);
});

test('los permisos salen del rol: un cliente no entra a gestiones de administración', async () => {
	const datos = datosDeCliente();
	await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });
	const { token } = await iniciarSesión(datos.correo);
	assert.equal((await pedir('/perfiles/clientes', { token })).estado, 403);
	assert.equal((await pedir('/pagos/cobros', { método: 'POST', token })).estado, 403);

	const administrador = await nuevoAdministrador('Administrador de Clientes');
	assert.equal((await pedir('/solicitudes', { token: administrador.token })).estado, 403);
});

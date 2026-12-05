import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcrypt';
import { EstadoUsuario } from '../../../src/dominio/controlAcceso/EstadoUsuario.js';
import { PreguntaDeSeguridad } from '../../../src/dominio/controlAcceso/PreguntaDeSeguridad.js';
import { Usuario } from '../../../src/dominio/controlAcceso/Usuario.js';

test('iniciarSesión compara contra el hash almacenado', () => {
	const usuario = new Usuario({ contraseña: bcrypt.hashSync('clave-correcta', 4) });
	assert.equal(usuario.iniciarSesión('clave-correcta'), true);
	assert.equal(usuario.iniciarSesión('clave-erronea'), false);
});

test('restablecerContraseña guarda un hash y deja de aceptar la anterior', () => {
	const usuario = new Usuario({ contraseña: bcrypt.hashSync('clave-anterior', 4) });
	assert.equal(usuario.restablecerContraseña('clave-nueva'), true);
	assert.notEqual(usuario.contraseña, 'clave-nueva');
	assert.equal(usuario.iniciarSesión('clave-nueva'), true);
	assert.equal(usuario.iniciarSesión('clave-anterior'), false);
});

test('activar e inhabilitar devuelven falso si ya estaba en ese estado', () => {
	const usuario = new Usuario();
	assert.equal(usuario.activar(), false);
	assert.equal(usuario.inhabilitar(), true);
	assert.equal(usuario.estado, EstadoUsuario.Inhabilitado);
	assert.equal(usuario.inhabilitar(), false);
	assert.equal(usuario.activar(), true);
});

test('validarRespuesta compara contra el hash almacenado', () => {
	const pregunta = new PreguntaDeSeguridad({ pregunta: '¿Mascota?', respuesta: bcrypt.hashSync('Luna', 4) });
	assert.equal(pregunta.validarRespuesta('Luna'), true);
	assert.equal(pregunta.validarRespuesta('Sol'), false);
});

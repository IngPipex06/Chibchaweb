import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rol } from '../../src/dominio/controlAcceso/Rol.js';
import { CierreMensual } from '../../src/dominio/facturacion/CierreMensual.js';
import { GestorDeRespaldoCifrado } from '../../src/dominio/respaldo/GestorDeRespaldoCifrado.js';

test('agrega y quita elementos de las colecciones', () => {
	const permiso = { nombre: 'Gestionar' };
	const rol = new Rol({ permisos: [] });
	assert.equal(rol.agregarPermiso(permiso), true);
	assert.equal(rol.tienePermiso('Gestionar'), true);
	assert.equal(rol.quitarPermiso(permiso), true);
	assert.equal(rol.tienePermiso('Gestionar'), false);
});

test('agregar devuelve falso si ya está y quitar devuelve falso si no está', () => {
	for (const [objeto, sufijo] of [
		[new CierreMensual(), 'Comisión'],
		[new GestorDeRespaldoCifrado(), 'ArchivoDeRespaldo'],
	]) {
		const elemento = {};
		assert.equal(objeto[`agregar${sufijo}`](elemento), true);
		assert.equal(objeto[`agregar${sufijo}`](elemento), false);
		assert.equal(objeto[`quitar${sufijo}`](elemento), true);
		assert.equal(objeto[`quitar${sufijo}`](elemento), false);
	}
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RegistroLegado } from '../../../src/dominio/migracion/RegistroLegado.js';

const VÁLIDO = {
	idClienteLegado: 'L-1',
	nombre: 'Ana',
	dominio: 'ana.co',
	planDeHosting: 'Chibcha-Oro/Windows/Mensual',
	estado: 'Activo',
	tarjeta: '4111111111111111|12/2099',
	correo: 'ana@prueba.com',
	númeroDeLínea: 2,
};

test('un registro correcto pasa las reglas', () => {
	const registro = new RegistroLegado(VÁLIDO);
	assert.equal(registro.validar(), true);
	assert.deepEqual(registro.reglasIncumplidas, []);
});

test('UC42: todas las reglas incumplidas quedan juntas', () => {
	const registro = new RegistroLegado({
		...VÁLIDO,
		planDeHosting: 'Chibcha-Bronce/Linux/Mensual',
		tarjeta: '123|12/2099',
		correo: 'correo-malo',
	});
	assert.equal(registro.validar(), false);
	assert.deepEqual(registro.reglasIncumplidas, [
		'plan de hosting: combinación no válida',
		'formato seguro: correo',
		'formato seguro: tarjeta',
	]);
});

test('un registro incompleto es error de esquema', () => {
	const registro = new RegistroLegado({ idClienteLegado: 'L-3', nombre: 'Ana' });
	assert.equal(registro.validar(), false);
	assert.deepEqual(registro.reglasIncumplidas, ['esquema: faltan campos obligatorios']);
});

test('estado desconocido y tarjeta vencida se rechazan', () => {
	const estado = new RegistroLegado({ ...VÁLIDO, estado: 'Moroso' });
	const vencida = new RegistroLegado({ ...VÁLIDO, tarjeta: '4111111111111111|01/2000' });
	assert.equal(estado.validar(), false);
	assert.deepEqual(estado.reglasIncumplidas, ['esquema: estado no reconocido']);
	assert.equal(vencida.validar(), false);
	assert.deepEqual(vencida.reglasIncumplidas, ['formato seguro: tarjeta']);
});

test('validar limpia las reglas de una validación anterior', () => {
	const registro = new RegistroLegado({ ...VÁLIDO, correo: 'malo' });
	registro.validar();
	assert.equal(registro.validar(), false);
	assert.deepEqual(registro.reglasIncumplidas, ['formato seguro: correo']);
});

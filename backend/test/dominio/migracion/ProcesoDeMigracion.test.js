import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EstadoMigración } from '../../../src/dominio/migracion/EstadoMigracion.js';
import { HistorialDeMigración } from '../../../src/dominio/migracion/HistorialDeMigracion.js';
import { ProcesoDeMigración } from '../../../src/dominio/migracion/ProcesoDeMigracion.js';

const ENCABEZADO = 'ID_Cliente_Legado,Nombre,Dominio,Plan de Hosting,Estado,Tarjeta,Correo';
const archivo = (...filas) => Buffer.from([ENCABEZADO, ...filas].join('\n'));

test('UC42: una falla estructural revierte el proceso', () => {
	for (const contenido of [Buffer.from('basura'), Buffer.from([0xff, 0xfe, 0x00]), Buffer.from(`${ENCABEZADO}\nL-1\0`)]) {
		const proceso = new ProcesoDeMigración();
		assert.equal(proceso.ejecutar(contenido), false);
		assert.equal(proceso.estado, EstadoMigración.RevertidoPorErrorEstructural);
	}
});

test('un archivo con el encabezado esperado deja el proceso en curso', () => {
	const proceso = new ProcesoDeMigración();
	assert.equal(proceso.ejecutar(archivo('L-1,Ana')), true);
	assert.equal(proceso.estado, EstadoMigración.EnProgreso);
	assert.notEqual(proceso.fechaEjecución, null);
});

test('Memento: el punto guarda la posición y restaurarDesde la recupera', () => {
	const proceso = new ProcesoDeMigración();
	const historial = new HistorialDeMigración({ proceso });
	proceso.posiciónActual = 2;
	proceso.registrosMigrados = 2;
	assert.equal(proceso.pausar(), true);
	assert.equal(proceso.estado, EstadoMigración.Pausado);
	const punto = proceso.crearPuntoDeControl();
	assert.equal(historial.guardarPunto(punto), true);
	assert.equal(historial.guardarPunto(punto), false);
	proceso.posiciónActual = 0;
	assert.equal(proceso.restaurarDesde(historial.últimoPunto()), true);
	assert.equal(proceso.posiciónActual, 2);
	assert.equal(proceso.estado, EstadoMigración.EnProgreso);
});

test('solo se pausa una migración en curso', () => {
	const proceso = new ProcesoDeMigración({ estado: EstadoMigración.Completado });
	assert.equal(proceso.pausar(), false);
});

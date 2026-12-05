import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../../../src/config/baseDeDatos.js';
import { iniciar, nuevoAdministrador, pedir, terminar, único } from '../ayudante.js';

const ENCABEZADO = 'ID_Cliente_Legado,Nombre,Dominio,Plan de Hosting,Estado,Tarjeta,Correo';
let token;

before(async () => {
	await iniciar();
	({ token } = await nuevoAdministrador('Administrador de Personal'));
});
after(terminar);

function archivoLegado() {
	const c = único();
	return [
		ENCABEZADO,
		`${c}-1,Ana Uno,ana-${c}.com,Chibcha-Oro/Unix/Mensual,Activo,4111111111111111|12/2030,ana-${c}@x.co`,
		`${c}-2,Beto Dos,beto-${c}.com,Chibcha-Plata/Windows/Anual,Activo,5555555555554444|01/2031,beto-${c}@x.co`,
		`${c}-1,Ana Repetida,ana2-${c}.com,Chibcha-Oro/Unix/Mensual,Activo,4111111111111111|12/2030,ana2-${c}@x.co`,
		`${c}-3,Caro Tres,caro-${c}.com,Chibcha-Oro/Linux/Mensual,Activo,4111111111111112|12/2030,caro-mal`,
		`${c}-5,Incompleto`,
	].join('\n');
}

const migrar = (archivo) =>
	pedir('/migraciones?nombreArchivo=legado.csv', { método: 'POST', cuerpo: archivo, token, tipo: 'text/csv' });

test('migrar datos legados: migra, omite duplicados y reporta inconsistencias', async () => {
	const { estado, cuerpo } = await migrar(archivoLegado());
	assert.equal(estado, 201);
	assert.equal(cuerpo.estado, 'Completado');
	assert.equal(cuerpo.registrosMigrados, 2);
	assert.equal(cuerpo.duplicadosOmitidos, 1);
	assert.equal(cuerpo.inconsistencias, 2);

	const reporte = await pedir(`/migraciones/${cuerpo.id}/inconsistencias`, { token });
	assert.equal(reporte.estado, 200);
	assert.equal(reporte.cuerpo.nombreArchivo, 'legado.csv');
	assert.equal(reporte.cuerpo.entradas.length, 2);
	assert.ok(reporte.cuerpo.entradas.every((entrada) => entrada.reglasIncumplidas.length > 0));
	assert.doesNotMatch(JSON.stringify(reporte.cuerpo), /4111111111111112/);

	const { rows } = await pool.query('SELECT count(*)::int AS puntos FROM punto_de_control_migracion p JOIN historial_de_migracion h ON h.id = p."historialId" WHERE h."procesoMigracionId" = $1', [cuerpo.id]);
	assert.ok(rows[0].puntos >= 1);
});

test('un archivo sin la estructura esperada da 422; una migración completada no se pausa', async () => {
	assert.equal((await migrar('mal,encabezado\n1')).estado, 422);
	const { cuerpo } = await migrar(archivoLegado());
	assert.equal((await pedir(`/migraciones/${cuerpo.id}/pausar`, { método: 'POST', token })).estado, 409);
});

test('reanudar exige el mismo archivo', async () => {
	const archivo = archivoLegado();
	const { cuerpo } = await migrar(archivo);
	await pool.query(`UPDATE proceso_de_migracion SET "estado" = 'Pausado' WHERE "id" = $1`, [cuerpo.id]);
	const reanudar = (contenido) =>
		pedir(`/migraciones/${cuerpo.id}/reanudar`, { método: 'POST', cuerpo: contenido, token, tipo: 'text/csv' });

	assert.equal((await reanudar(`${archivo}\nL9,x`)).estado, 409);
	const mismo = await reanudar(archivo);
	assert.equal(mismo.estado, 200);
	assert.equal(mismo.cuerpo.estado, 'Completado');
});

test('migrar exige el permiso', async () => {
	assert.equal((await pedir('/migraciones/00000000-0000-0000-0000-000000000000/inconsistencias')).estado, 401);
	assert.equal((await pedir('/migraciones/no-es-uuid/inconsistencias', { token })).estado, 404);
});

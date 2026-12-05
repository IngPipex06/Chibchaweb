import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CierreMensual } from '../../../src/dominio/facturacion/CierreMensual.js';
import { Comisión } from '../../../src/dominio/facturacion/Comision.js';
import { CategoríaDistribuidor } from '../../../src/dominio/perfilesDistribuidores/CategoriaDistribuidor.js';
import { Distribuidor } from '../../../src/dominio/perfilesDistribuidores/Distribuidor.js';

const leerArchivo = async (documento) => {
	const partes = [];
	for await (const parte of documento) partes.push(parte);
	return Buffer.concat(partes);
};

const dominios = (n) => Array.from({ length: n }, (_, i) => ({ id: i }));

function cerrar(distribuidor, montoFacturado) {
	distribuidor.recalcularCategoría();
	const comisión = new Comisión({ período: '2026-09' });
	comisión.calcular(distribuidor, montoFacturado);
	const cierre = new CierreMensual({ período: '2026-09' });
	cierre.agregarComisión(comisión);
	assert.equal(cierre.ejecutar(), true);
	return { cierre, comisión };
}

test('UC27: con 100 dominios sigue Básico y no cambia', () => {
	const distribuidor = new Distribuidor({ dominiosGestionados: dominios(100) });
	assert.equal(distribuidor.recalcularCategoría(), false);
	const { comisión } = cerrar(distribuidor, 1000);
	assert.equal(distribuidor.categoría, CategoríaDistribuidor.Básico);
	assert.equal(comisión.porcentajeAplicado, 10);
	assert.equal(comisión.monto, 100);
});

test('UC27: con 101 dominios sube a Premium y UC28 aplica el 15%', () => {
	const distribuidor = new Distribuidor({ dominiosGestionados: dominios(101) });
	assert.equal(distribuidor.recalcularCategoría(), true);
	const { comisión } = cerrar(distribuidor, 1000);
	assert.equal(distribuidor.categoría, CategoríaDistribuidor.Premium);
	assert.equal(comisión.monto, 150);
});

test('UC27: Premium baja a Básico cuando deja de superar el umbral', () => {
	const distribuidor = new Distribuidor({ categoría: CategoríaDistribuidor.Premium, dominiosGestionados: dominios(5) });
	assert.equal(distribuidor.recalcularCategoría(), true);
	assert.equal(distribuidor.comisiónAplicable, 10);
});

test('UC26 A5: sin facturación la comisión es cero y no se genera cheque', () => {
	const { cierre, comisión } = cerrar(new Distribuidor(), 0);
	assert.equal(comisión.monto, 0);
	assert.equal(comisión.cheque, null);
	assert.notEqual(cierre.fechaEjecución, null);
});

test('UC28 redondea al centavo y UC29 toma el monto y el número del banco', () => {
	const { comisión } = cerrar(new Distribuidor(), 333.35);
	assert.equal(comisión.monto, 33.34);
	assert.equal(comisión.cheque.monto, 33.34);
	assert.match(comisión.cheque.número, /^CHQ-[0-9A-F]{8}$/);
});

test('UC29: el cheque se exporta como PDF', async () => {
	const { comisión } = cerrar(new Distribuidor(), 1000);
	const contenido = await leerArchivo(comisión.cheque.exportarPDF());
	assert.equal(contenido.subarray(0, 4).toString(), '%PDF');
});

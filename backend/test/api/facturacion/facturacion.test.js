import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../../../src/config/baseDeDatos.js';
import { CONTRASEÑA, iniciar, nuevoAdministrador, nuevoCliente, pedir, terminar, único } from '../ayudante.js';

const período = new Date().toLocaleDateString('sv-SE').slice(0, 7);
const PERIODO_CERRADO = '2025-01';
let token;

before(async () => {
	await iniciar();
	({ token } = await nuevoAdministrador('Administrador de Clientes'));
});
after(terminar);

test('consultar titulares por facturar y generar la factura una sola vez por periodo', async () => {
	const cliente = await nuevoCliente({ tipoDePaquete: 'Chibcha-Oro', periodicidadDePago: 'Trimestral' });

	const titulares = await pedir(`/facturacion/titulares?período=${período}`, { token });
	assert.equal(titulares.estado, 200);
	const titular = titulares.cuerpo.find((fila) => fila.id === cliente.id);
	assert.equal(titular.total, 35000 * 3);

	const factura = await pedir('/facturacion/facturas', { método: 'POST', cuerpo: { titularId: cliente.id, período }, token });
	assert.equal(factura.estado, 201);
	assert.equal(factura.cuerpo.monto, 105000);
	assert.equal(factura.cuerpo.estado, 'Pendiente');

	const otra = await pedir('/facturacion/facturas', { método: 'POST', cuerpo: { titularId: cliente.id, período }, token });
	assert.equal(otra.estado, 409);
	const después = await pedir(`/facturacion/titulares?período=${período}`, { token });
	assert.ok(después.estado === 404 || !después.cuerpo.some((fila) => fila.id === cliente.id));
});

test('periodo mal escrito da 400 y titular inexistente 404', async () => {
	assert.equal((await pedir('/facturacion/titulares?período=2025-13', { token })).estado, 400);
	const inexistente = await pedir('/facturacion/facturas', {
		método: 'POST',
		cuerpo: { titularId: '00000000-0000-0000-0000-000000000000', período },
		token,
	});
	assert.equal(inexistente.estado, 404);
});

test('cierre mensual: comisión y cheque del distribuidor, una sola vez por mes terminado', async () => {
	const canales = await nuevoAdministrador('Administrador de Canales');
	const clave = único();
	const { cuerpo: distribuidor } = await pedir('/perfiles/distribuidores', {
		método: 'POST',
		cuerpo: { correo: `${clave}@canal.com`, contraseña: CONTRASEÑA, razónSocial: `Canal ${clave}`, nit: clave },
		token: canales.token,
	});
	// Factura ya emitida del distribuidor en el mes a cerrar: es lo que la comisión toma como facturado.
	await pool.query(
		`INSERT INTO factura ("titularPagadorId", "número", "fechaEmisión", "fechaVencimiento", "período", "monto", "estado")
		 VALUES ($1, $2, '2025-01-10', '2025-02-10', $3, 200000, 'Pagada')`,
		[distribuidor.id, `FAC-${900000 + Math.floor(Math.random() * 99999)}`, PERIODO_CERRADO],
	);

	assert.equal((await pedir('/facturacion/cierres', { método: 'POST', cuerpo: { período }, token })).estado, 400);

	const cierre = await pedir('/facturacion/cierres', { método: 'POST', cuerpo: { período: PERIODO_CERRADO }, token });
	assert.equal(cierre.estado, 201);
	const resultado = cierre.cuerpo.resultados.find((fila) => fila.distribuidorId === distribuidor.id);
	assert.equal(resultado.comisión, 20000);
	assert.ok(resultado.chequeId);

	const pdf = await pedir(`/facturacion/cheques/${resultado.chequeId}/pdf`, { token });
	assert.equal(pdf.estado, 200);
	assert.equal(pdf.cuerpo.subarray(0, 4).toString(), '%PDF');

	const otraVez = await pedir('/facturacion/cierres', { método: 'POST', cuerpo: { período: PERIODO_CERRADO }, token });
	assert.equal(otraVez.estado, 409);
});

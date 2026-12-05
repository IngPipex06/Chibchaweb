import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { TARJETA_MASTERCARD, TARJETA_VISA, iniciar, nuevoAdministrador, nuevoCliente, pedir, terminar } from '../ayudante.js';

const período = new Date().toLocaleDateString('sv-SE').slice(0, 7);

before(iniciar);
after(terminar);

test('el área de pagos ofrece las dos vías', async () => {
	const { token } = await nuevoCliente();
	const { estado, cuerpo } = await pedir('/pagos', { token });
	assert.equal(estado, 200);
	assert.deepEqual(cuerpo, ['Métodos de pago', 'Comprobantes']);
});

test('agregar, repetir, modificar y eliminar métodos de pago', async () => {
	const { token } = await nuevoCliente();
	const medios = await pedir('/pagos/medios', { token });
	assert.equal(medios.cuerpo.length, 1);

	const repetida = await pedir('/pagos/medios', { método: 'POST', cuerpo: TARJETA_VISA, token });
	assert.equal(repetida.estado, 409);

	const agregada = await pedir('/pagos/medios', { método: 'POST', cuerpo: TARJETA_MASTERCARD, token });
	assert.equal(agregada.estado, 201);
	assert.equal(agregada.cuerpo.tipoTarjeta, 'Mastercard');

	const inválida = await pedir('/pagos/medios', { método: 'POST', cuerpo: { ...TARJETA_VISA, numero: '4111111111111112' }, token });
	assert.equal(inválida.estado, 400);

	const modificada = await pedir(`/pagos/medios/${agregada.cuerpo.id}`, {
		método: 'PUT',
		cuerpo: { ...TARJETA_MASTERCARD, fechaExpiración: '2032-01-31' },
		token,
	});
	assert.equal(modificada.estado, 200);
	assert.notEqual(modificada.cuerpo.id, agregada.cuerpo.id);

	assert.equal((await pedir(`/pagos/medios/${modificada.cuerpo.id}`, { método: 'DELETE', token })).estado, 204);
	assert.equal((await pedir(`/pagos/medios/${agregada.cuerpo.id}`, { método: 'DELETE', token })).estado, 404);
	assert.equal((await pedir('/pagos/medios', { token })).cuerpo.length, 1);
});

test('ejecutar cobros deja comprobante y la factura pagada; el titular descarga el PDF', async () => {
	const cliente = await nuevoCliente();
	const administrador = await nuevoAdministrador('Administrador de Clientes');
	await pedir('/facturacion/facturas', { método: 'POST', cuerpo: { titularId: cliente.id, período }, token: administrador.token });

	const cobros = await pedir('/pagos/cobros', { método: 'POST', token: administrador.token });
	assert.equal(cobros.estado, 201);
	assert.ok(cobros.cuerpo.exitosos + cobros.cuerpo.fallidos >= 1);

	const comprobantes = await pedir('/pagos/comprobantes', { token: cliente.token });
	assert.equal(comprobantes.cuerpo.length, 1);
	const [comprobante] = comprobantes.cuerpo;
	assert.equal(comprobante.período, período);
	assert.equal(comprobante.tipoTarjeta, 'Visa');

	const detalle = await pedir(`/pagos/comprobantes/${comprobante.id}`, { token: cliente.token });
	assert.equal(detalle.estado, 200);
	const pdf = await pedir(`/pagos/comprobantes/${comprobante.id}/recibo`, { token: cliente.token });
	assert.equal(pdf.estado, 200);
	assert.equal(pdf.cuerpo.subarray(0, 4).toString(), '%PDF');

	const ajeno = await nuevoCliente();
	assert.equal((await pedir(`/pagos/comprobantes/${comprobante.id}`, { token: ajeno.token })).estado, 404);
});

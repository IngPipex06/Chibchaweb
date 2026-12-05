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

const mesDesplazado = (desplazamiento) => {
	const [año, mes] = período.split('-').map(Number);
	return new Date(año, mes - 1 + desplazamiento, 1).toLocaleDateString('sv-SE').slice(0, 7);
};

test('el paquete se cobra al empezar cada ciclo, contado desde la primera factura', async () => {
	const cliente = await nuevoCliente({ tipoDePaquete: 'Chibcha-Oro', periodicidadDePago: 'Trimestral' });
	// Primera factura del cliente el mes anterior: cubre ese mes, este y el siguiente.
	await pool.query(
		`INSERT INTO factura ("titularPagadorId", "número", "fechaEmisión", "fechaVencimiento", "período", "monto", "estado")
		 VALUES ($1, $2, CURRENT_DATE, CURRENT_DATE + 30, $3, 105000, 'Pagada')`,
		[cliente.id, `FAC-${900000 + Math.floor(Math.random() * 99999)}`, mesDesplazado(-1)],
	);

	const dentroDelCiclo = await pedir(`/facturacion/titulares?período=${período}`, { token });
	assert.ok(dentroDelCiclo.estado === 404 || !dentroDelCiclo.cuerpo.some((fila) => fila.id === cliente.id));
	const sinCargos = await pedir('/facturacion/facturas', { método: 'POST', cuerpo: { titularId: cliente.id, período }, token });
	assert.equal(sinCargos.estado, 409);

	const cicloNuevo = await pedir(`/facturacion/titulares?período=${mesDesplazado(2)}`, { token });
	assert.equal(cicloNuevo.cuerpo.find((fila) => fila.id === cliente.id).cargos.hosting, 35000 * 3);
});

test('los dominios del cliente con distribuidor se le facturan al distribuidor, no al cliente', async () => {
	const canales = await nuevoAdministrador('Administrador de Canales');
	const clave = único();
	const { cuerpo: distribuidor } = await pedir('/perfiles/distribuidores', {
		método: 'POST',
		cuerpo: { correo: `${clave}@canal.com`, contraseña: CONTRASEÑA, razónSocial: `Canal ${clave}`, nit: clave },
		token: canales.token,
	});
	const cliente = await nuevoCliente({ tipoDePaquete: 'Chibcha-Plata', periodicidadDePago: 'Mensual' });
	for (const distribuidorId of [undefined, distribuidor.id]) {
		const { cuerpo: solicitud } = await pedir('/solicitudes', {
			método: 'POST',
			cuerpo: { nombreDominioSolicitado: `${único()}.com`, distribuidorId },
			token: cliente.token,
		});
		assert.equal((await pedir(`/solicitudes/${solicitud.id}/envio`, { método: 'POST', token: cliente.token })).estado, 200);
	}

	const { cuerpo: titulares } = await pedir(`/facturacion/titulares?período=${período}`, { token });
	assert.deepEqual(titulares.find((fila) => fila.id === cliente.id).cargos, { hosting: 20000, dominios: 15000, servicios: 0 });
	assert.equal(titulares.find((fila) => fila.id === distribuidor.id).cargos.dominios, 15000);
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

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, mock, test } from 'node:test';

const carpeta = await mkdtemp(join(tmpdir(), 'chibchaweb-'));
process.env.RUTA_RESPALDO = join(carpeta, 'contingencia.jsonl');

const { pool } = await import('../../../src/config/baseDeDatos.js');
const { OrigenRespaldo } = await import('../../../src/dominio/respaldo/OrigenRespaldo.js');
const { aplicadorDeRespaldoDeClientes } = await import('../../../src/servicios/perfilesClientes/ServicioDeClientes.js');
const { aplicadoresDeRespaldoDePagos } = await import('../../../src/servicios/pagos/ServicioDePagos.js');
const { cargarAlgoritmoVigente, reconciliar } = await import('../../../src/servicios/respaldo/ServicioDeContingencia.js');
const { TARJETA_MASTERCARD, datosDeCliente, iniciar, nuevoAdministrador, nuevoCliente, pedir, terminar, único } = await import(
	'../ayudante.js'
);

const aplicadores = { [OrigenRespaldo.PerfilCliente]: aplicadorDeRespaldoDeClientes, ...aplicadoresDeRespaldoDePagos };

before(async () => {
	await iniciar();
	await cargarAlgoritmoVigente();
});
after(async () => {
	await terminar();
	await rm(carpeta, { recursive: true, force: true });
});

/** pool.query también pasa por connect, con callback: solo se cortan las transacciones. */
function simularCaída() {
	const original = pool.connect;
	return mock.method(pool, 'connect', function (...argumentos) {
		if (argumentos.length > 0) return original.apply(this, argumentos);
		return Promise.reject(Object.assign(new Error('caída simulada'), { code: 'ECONNREFUSED' }));
	});
}

const existe = async (correo) => (await pool.query('SELECT 1 FROM usuario WHERE "correo" = $1', [correo])).rowCount === 1;

test('con la base caída el registro y la tarjeta se respaldan cifrados y se reconcilian después', async () => {
	const cliente = await nuevoCliente();
	const datos = datosDeCliente();

	const caída = simularCaída();
	let registro;
	let tarjeta;
	try {
		registro = await pedir('/usuarios/registro', { método: 'POST', cuerpo: datos });
		tarjeta = await pedir('/pagos/medios', { método: 'POST', cuerpo: TARJETA_MASTERCARD, token: cliente.token });
	} finally {
		caída.mock.restore();
	}
	assert.equal(registro.estado, 202);
	assert.equal(registro.cuerpo.pendienteDeReconciliacion, true);
	assert.equal(tarjeta.estado, 202);

	const archivo = await readFile(process.env.RUTA_RESPALDO, 'utf8');
	assert.equal(archivo.trim().split('\n').length, 2);
	assert.doesNotMatch(archivo, new RegExp(datos.correo));
	assert.doesNotMatch(archivo, /5555555555554444/);
	assert.equal(await existe(datos.correo), false);

	assert.deepEqual(await reconciliar(aplicadores), { aplicados: 2, pendientes: 0 });
	assert.equal(await existe(datos.correo), true);
	assert.equal((await pedir('/pagos/medios', { token: cliente.token })).cuerpo.length, 2);
	assert.deepEqual(await reconciliar(aplicadores), { aplicados: 0, pendientes: 0 });
});

test('lo que no tiene origen de respaldo responde 503 con la base caída', async () => {
	const { token } = await nuevoAdministrador('Administrador de Canales');
	const clave = único();
	const caída = simularCaída();
	let respuesta;
	try {
		respuesta = await pedir('/perfiles/distribuidores', {
			método: 'POST',
			cuerpo: { correo: `${clave}@canal.com`, contraseña: 'clave-segura', razónSocial: 'Canal', nit: clave },
			token,
		});
	} finally {
		caída.mock.restore();
	}
	assert.equal(respuesta.estado, 503);
});

import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import { entorno } from './entorno.js';

// NUMERIC llega como número y DATE como texto AAAA-MM-DD, igual que en el dominio.
pg.types.setTypeParser(1700, (valor) => Number(valor));
pg.types.setTypeParser(1082, (valor) => valor);

export const pool = new pg.Pool({ connectionString: entorno.urlBaseDeDatos });

// Dentro de enTransaccion, los gateways usan la conexión de la transacción sin recibirla como parámetro.
const transaccionActual = new AsyncLocalStorage();

export function consultar(texto, valores) {
	return (transaccionActual.getStore() ?? pool).query(texto, valores);
}

const CODIGOS_DE_CAIDA = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EPIPE', '57P01', '57P02', '57P03']);

/** Distingue una base caída de un error de datos. La clase 08 de PostgreSQL es de conexión. */
export function esCaidaDeBase(error) {
	const codigo = String(error?.code ?? '');
	return (
		CODIGOS_DE_CAIDA.has(codigo) ||
		codigo.startsWith('08') ||
		/Connection terminated|not queryable/i.test(error?.message ?? '')
	);
}

// Sin estos oyentes, perder la conexión con la base tumbaría el proceso.
pool.on('error', (error) => console.error('Conexión inactiva perdida:', error.message));

const NIVELES_DE_AISLAMIENTO = new Set(['READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE']);

/** El cobro usa SERIALIZABLE; si dos cobros chocan, PostgreSQL responde 40001 y el servicio contesta 409. */
export async function enTransaccion(trabajo, aislamiento = 'READ COMMITTED') {
	if (!NIVELES_DE_AISLAMIENTO.has(aislamiento)) throw new Error(`Nivel de aislamiento no válido: ${aislamiento}`);
	const conexion = await pool.connect();
	const ignorarErrorDeConexion = () => {};
	conexion.on('error', ignorarErrorDeConexion);
	try {
		await conexion.query(`BEGIN ISOLATION LEVEL ${aislamiento}`);
		const resultado = await transaccionActual.run(conexion, () => trabajo(conexion));
		await conexion.query('COMMIT');
		return resultado;
	} catch (error) {
		await conexion.query('ROLLBACK').catch(() => {});
		throw error;
	} finally {
		conexion.removeListener('error', ignorarErrorDeConexion);
		conexion.release();
	}
}

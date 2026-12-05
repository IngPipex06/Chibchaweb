import { pool } from '../src/config/baseDeDatos.js';
import { aplicadoresDeRespaldoDeMigracion } from '../src/servicios/migracion/ServicioDeMigracion.js';
import { aplicadoresDeRespaldoDePagos } from '../src/servicios/pagos/ServicioDePagos.js';
import { aplicadorDeRespaldoDeClientes } from '../src/servicios/perfilesClientes/ServicioDeClientes.js';
import { OrigenRespaldo } from '../src/dominio/respaldo/OrigenRespaldo.js';
import { reconciliar } from '../src/servicios/respaldo/ServicioDeContingencia.js';

const { aplicados, pendientes } = await reconciliar({
	[OrigenRespaldo.PerfilCliente]: aplicadorDeRespaldoDeClientes,
	...aplicadoresDeRespaldoDePagos,
	...aplicadoresDeRespaldoDeMigracion,
});
console.log(`Reconciliados: ${aplicados}. Pendientes: ${pendientes}.`);
await pool.end();

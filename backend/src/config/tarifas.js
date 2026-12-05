import { PeriodicidadDePago } from '../dominio/perfilesClientes/PeriodicidadDePago.js';
import { TipoDePaqueteHosting } from '../dominio/perfilesClientes/TipoDePaqueteHosting.js';

/**
 * Tarifas de la generación de factura. La especificación no fija precios: son valores de ejemplo, en pesos.
 * El paquete cuesta su precio mensual por los meses de la periodicidad y se cobra al empezar cada ciclo; cada dominio se cobra una vez.
 * `servicios` queda en 0 porque ningún caso de uso define servicios cobrables.
 */
export const TARIFAS = Object.freeze({
	paqueteMensual: Object.freeze({
		[TipoDePaqueteHosting['Chibcha-Plata']]: 20000,
		[TipoDePaqueteHosting['Chibcha-Oro']]: 35000,
		[TipoDePaqueteHosting['Chibcha-Platino']]: 50000,
	}),
	dominio: 15000,
	servicios: 0,
});

export const MESES_POR_PERIODICIDAD = Object.freeze({
	[PeriodicidadDePago.Mensual]: 1,
	[PeriodicidadDePago.Trimestral]: 3,
	[PeriodicidadDePago.Semestral]: 6,
	[PeriodicidadDePago.Anual]: 12,
});

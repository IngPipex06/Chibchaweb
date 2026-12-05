import { app } from './app.js';
import { entorno } from './config/entorno.js';
import { cargarAlgoritmoVigente } from './servicios/respaldo/ServicioDeContingencia.js';

const PERIODO_DE_RELECTURA = 60 * 1000;

// El respaldo actúa cuando la base cae: el algoritmo vigente se lee al arrancar y se relee cada minuto.
await cargarAlgoritmoVigente();

app.listen(entorno.puerto, () => {
	console.log(`API de ChibchaWeb en el puerto ${entorno.puerto}`);
});

setInterval(() => {
	cargarAlgoritmoVigente().catch((error) => console.error('No se pudo releer el algoritmo de respaldo', error));
}, PERIODO_DE_RELECTURA);

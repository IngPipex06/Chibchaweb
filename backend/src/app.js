import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { manejarErrores } from './api/middleware/errores.js';
import { rutasDeControlDeAcceso } from './api/rutas/controlAcceso.rutas.js';
import { rutasDeFacturacion } from './api/rutas/facturacion.rutas.js';
import { rutasDeMigracion } from './api/rutas/migracion.rutas.js';
import { rutasDePagos } from './api/rutas/pagos.rutas.js';
import { rutasDePerfiles } from './api/rutas/perfiles.rutas.js';
import { rutasDeSolicitudes } from './api/rutas/solicitudes.rutas.js';
import { rutasDeSoporte } from './api/rutas/soporte.rutas.js';

export const app = express();

app.use(express.json());
app.use('/api/usuarios', rutasDeControlDeAcceso);
app.use('/api/perfiles', rutasDePerfiles);
app.use('/api/facturacion', rutasDeFacturacion);
app.use('/api/pagos', rutasDePagos);
app.use('/api/solicitudes', rutasDeSolicitudes);
app.use('/api/soporte', rutasDeSoporte);
app.use('/api/migraciones', rutasDeMigracion);

// En producción la misma aplicación sirve el front compilado; en desarrollo lo sirve Vite.
const carpetaDelFront = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
if (existsSync(carpetaDelFront)) {
	app.use(express.static(carpetaDelFront));
	// Las rutas del front se resuelven en el navegador: toda página devuelve index.html.
	app.use((req, res, next) => {
		if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
		res.sendFile('index.html', { root: carpetaDelFront });
	});
}
app.use(manejarErrores);

# ChibchaWeb

Plataforma de hosting y registro de dominios, desarrollada para la asignatura Fundamentos de Ingeniería de Software de la Universidad Distrital.

Atiende clientes, distribuidores, técnicos de soporte y administradores: registro y perfiles, facturación y cierre mensual, pagos, solicitudes de dominio, tickets de soporte y migración de datos legados.

## Estado

| Parte | Estado |
|---|---|
| Base de datos | Construida |
| Backend | Construido |
| Frontend | Construido (React, React Router y Vite en JavaScript) |

## Tecnologías

- **Backend:** Node.js 22 y Express 5
- **Base de datos:** PostgreSQL 17 en Docker
- **Frontend:** React 19, React Router 7 y Vite 8, en JavaScript

## Estructura

```
code/
├── package.json          instalar, construir y arrancar la aplicación completa
├── backend/
│   ├── src/
│   │   ├── api/          rutas y middleware
│   │   ├── servicios/    coordinación de cada caso de uso
│   │   ├── dominio/      clases del modelo y reglas de negocio
│   │   ├── datos/        gateways, lo único que contiene SQL de datos
│   │   └── config/       entorno, conexión, hash y cifrado
│   ├── scripts/          crear administrador, reconciliar respaldos y cargar datos de demostración
│   └── test/             pruebas de dominio, de gateways y de API
├── database/             migraciones, semillas e iniciar.sh
└── frontend/
    └── src/
        ├── api/          llamadas HTTP, sesión, errores, 202 y descargas
        ├── rutas/        rutas y protección por rol
        ├── componentes/  piezas reutilizables, y pagos y soporte del titular
        └── paginas/      público, cliente, distribuidor, administrador y técnico
```

Dentro de `dominio`, `servicios`, `datos/gateways`, `test/dominio` y `test/api` hay una carpeta por paquete del modelo:

| Carpeta | Paquete |
|---|---|
| `controlAcceso` | Gestión de Control de Acceso |
| `perfiles` | Gestión de Perfiles |
| `perfilesClientes` | Gestión de Perfiles de Clientes |
| `perfilesPersonal` | Gestión de Perfiles de Personal Interno |
| `perfilesDistribuidores` | Gestión de Perfiles de Distribuidores |
| `facturacion` | Facturación, Comisiones y Cierre Mensual |
| `pagos` | Gestión de Pagos |
| `solicitudes` | Gestión de Solicitudes de Dominio |
| `soporte` | Gestión de Soporte y Acuerdos de Nivel de Servicio |
| `migracion` | Migración de Datos |
| `respaldo` | Respaldo Cifrado de Contingencia |

## Arquitectura

Es un monolito de tres capas (presentación, lógica y datos). En producción una sola aplicación de Express sirve la API y el frontend compilado. El backend se divide así:

- `api` recibe la petición y llama a `servicios`.
- `servicios` coordina `datos` y `dominio`.
- `dominio` guarda las reglas de negocio y no importa `api`, `servicios` ni `datos`, ni contiene SQL.
- `datos` solo mueve filas entre la base y los servicios.

En el frontend:

- Pagos vive en `componentes/titular/` y se monta bajo `/cliente` y `/distribuidor`; Soporte vive en la misma carpeta y solo se monta bajo `/cliente`.
- La protección de rutas solo orienta; la seguridad está en el backend.
- Una respuesta 202 se muestra como pendiente de reconciliación.
- Los datos de tarjeta solo viven en memoria mientras se escribe el formulario.
- Los `id` de migración se guardan en el navegador, porque la API no lista migraciones.

## Puesta en marcha

Requisitos: Docker con Compose y Node.js 22.

1. Crea los archivos de entorno y cambia las contraseñas y los secretos. El `DATABASE_URL` de `backend/.env` debe coincidir con los datos de `.env`.

   ```sh
   cp .env.example .env
   cp backend/.env.example backend/.env
   ```

2. Levanta la base de datos. Las migraciones y las semillas se aplican solo cuando el volumen está vacío.

   ```sh
   docker compose up -d
   ```

3. Instala las dependencias del backend y del frontend.

   ```sh
   npm run instalar
   ```

4. Crea el primer administrador. Se crea por consola porque al principio nadie puede entrar a la página para crear personal; los demás se crean después desde la pantalla de personal interno.

   Entra a la carpeta `backend` (si ya estás en ella, omite esta línea):

   ```sh
   cd backend
   ```

   Copia la línea completa, cambia los valores si quieres y pégala en la terminal (`Ctrl+Shift+V`). Las variables y `npm run crear-admin` deben ir en el mismo comando: si `npm run crear-admin` se ejecuta aparte, no recibe los datos.

   ```sh
   ADMIN_CORREO=admin@ejemplo.com ADMIN_CONTRASENA=una-clave-segura ADMIN_NOMBRE="Nombre Apellido" ADMIN_TIPO_DOCUMENTO=CC ADMIN_DOCUMENTO=123456 ADMIN_ROL="Administrador de Personal" npm run crear-admin
   ```

   | Variable | Qué es | Valores válidos |
   |---|---|---|
   | `ADMIN_CORREO` | Correo para iniciar sesión | Un correo que no esté registrado |
   | `ADMIN_CONTRASENA` | Contraseña | Al menos 8 caracteres |
   | `ADMIN_NOMBRE` | Nombre completo | Entre comillas si tiene espacios |
   | `ADMIN_TIPO_DOCUMENTO` | Tipo de documento | `CC`, `CE` o `Pasaporte` |
   | `ADMIN_DOCUMENTO` | Número de documento | Un número que no esté registrado |
   | `ADMIN_ROL` | Rol del administrador | `"Administrador de Personal"`, `"Administrador de Clientes"` o `"Administrador de Canales"`, entre comillas y con mayúsculas |

   Si sale bien, la última línea es `Administrador creado: <id>`. Si no, el mensaje dice qué variable falla:

   | Mensaje | Causa y solución |
   |---|---|
   | `correo: El campo es obligatorio` | `npm run crear-admin` se ejecutó sin las variables. Pega de nuevo la línea completa. |
   | `No existe el archivo o el directorio` al hacer `cd backend` | Ya estabas en `backend`. Sigue con la línea del comando. |
   | La terminal muestra `>` y espera | El comando quedó incompleto. Presiona `Ctrl+C` y pega de nuevo la línea completa. |
   | `El valor ya está registrado` | El correo o el documento ya existen. Usa otros. |

   Para volver a la carpeta raíz antes del paso 5: `cd ..`.

5. Arranca la aplicación. Hay dos modos:

   - **Producción (un solo proceso).** Compila el frontend y arranca la aplicación; queda en `http://localhost:3000` (o el puerto de `PORT`), con la API en `/api` y las páginas en el resto de las rutas.

     ```sh
     npm run construir
     npm start
     ```

   - **Desarrollo.** En una terminal, `cd backend && npm run dev`; en otra, `cd frontend && npm run dev`. El frontend queda en `http://localhost:5173` y Vite reenvía `/api` al backend en `http://localhost:3000`. Si existe `frontend/dist`, el backend también lo sirve, pero los cambios del frontend solo se ven por Vite.

## Datos de demostración

Para probar la aplicación con datos parecidos a los reales, carga los datos de demostración. El cargador usa la API, como lo haría un usuario, y crea personal, distribuidores, clientes, dominios, facturas y pagos de los tres meses anteriores, dos cierres mensuales y tickets en distintos estados. El último mes queda sin cierre para ejecutarlo a mano.

1. En el paso 4 de la puesta en marcha, crea como primer administrador a Laura Martínez. Desde la carpeta `backend`:

   ```sh
   ADMIN_CORREO=laura.martinez@chibchaweb.co ADMIN_CONTRASENA=Clave12345 ADMIN_NOMBRE="Laura Martínez" ADMIN_TIPO_DOCUMENTO=CC ADMIN_DOCUMENTO=1015432876 ADMIN_ROL="Administrador de Personal" npm run crear-admin
   ```

2. Con la aplicación arrancada (paso 5), en otra terminal:

   ```sh
   cd backend
   npm run cargar-demo
   ```

   Las cuentas registradas desde la página u otros administradores no estorban. Antes de crear nada, el cargador revisa que exista Laura y que no existan las cuentas, documentos, NIT y dominios de la demostración ni facturas o cierres de esos tres meses; si algo choca, lo lista y no toca la base. Para cargar de nuevo, borra el volumen (`docker compose down -v`) y repite desde el paso 2.

Todas las cuentas usan la contraseña `Clave12345`. Son cuentas ficticias y solo sirven en tu equipo; no las uses en un despliegue real.

| Cuenta | Contraseña | Rol | Nombre | Nota |
|---|---|---|---|---|
| `laura.martinez@chibchaweb.co` | `Clave12345` | Administrador de Personal | Laura Martínez | Primer administrador |
| `andres.rojas@chibchaweb.co` | `Clave12345` | Administrador de Clientes | Andrés Felipe Rojas Pardo | |
| `camila.perez@chibchaweb.co` | `Clave12345` | Administrador de Canales | Camila Andrea Pérez Salazar | |
| `julian.torres@chibchaweb.co` | `Clave12345` | Técnico de Soporte | Julián David Torres Mejía | Nivel 1 |
| `mariana.castro@chibchaweb.co` | `Clave12345` | Técnico de Soporte | Mariana Castro Velandia | Nivel 1 |
| `valentina.gomez@chibchaweb.co` | `Clave12345` | Técnico de Soporte | Valentina Gómez Arango | Nivel 2 |
| `santiago.herrera@chibchaweb.co` | `Clave12345` | Técnico de Soporte | Santiago Herrera Quintero | Nivel 3 |
| `contacto@dominiosandinos.co` | `Clave12345` | Distribuidor | Dominios Andinos S.A.S. | |
| `ventas@redcaribedigital.co` | `Clave12345` | Distribuidor | Red Caribe Digital S.A.S. | |
| `info@llanosweb.co` | `Clave12345` | Distribuidor | Llanos Web Ltda. | Inhabilitado para probar Habilitar; no puede iniciar sesión |
| `carlos.ramirez@panaderialaespiga.com` | `Clave12345` | Cliente | Carlos Alberto Ramírez Ortiz | |
| `diana.ospina@ospinaabogados.com.co` | `Clave12345` | Cliente | Diana Marcela Ospina Restrepo | Dos tarjetas |
| `felipe.vargas@cafeteriaelportal.co` | `Clave12345` | Cliente | Felipe Vargas Londoño | |
| `natalia.ruiz@estudiocreativo.co` | `Clave12345` | Cliente | Natalia Ruiz Bermúdez | |
| `jorge.medina@ferreteriamedina.com` | `Clave12345` | Cliente | Jorge Enrique Medina Suárez | |
| `paula.restrepo@viajesrestrepo.co` | `Clave12345` | Cliente | Paula Restrepo Gaviria | Solicitud de dominio sin enviar |
| `luis.cardona@tiendanaturista.co` | `Clave12345` | Cliente | Luis Miguel Cardona Pineda | Solicitud de dominio sin enviar |
| `sophie.martin@lacasitafrancesa.co` | `Clave12345` | Cliente | Sophie Martin | |

## Scripts de la raíz

| Comando | Qué hace |
|---|---|
| `npm run instalar` | Instala las dependencias del backend y del frontend |
| `npm run construir` | Genera el frontend de producción en `frontend/dist/` |
| `npm start` | Arranca la aplicación completa: API y frontend compilado |

## Scripts del frontend

| Comando | Qué hace |
|---|---|
| `npm run dev` | Arranca el frontend con el proxy de `/api` |
| `npm run build` | Genera la versión de producción en `frontend/dist/` |
| `npm run preview` | Sirve `dist/` con el mismo proxy |
| `npm run lint` | Revisa el código con ESLint |

## Scripts del backend

| Comando | Qué hace |
|---|---|
| `npm start` | Arranca la API; si existe `frontend/dist`, también sirve el frontend |
| `npm run dev` | Arranca la API y la reinicia al cambiar el código |
| `npm test` | Corre las pruebas de dominio, de gateways y de API; necesita la base de datos encendida |
| `npm run crear-admin` | Crea un administrador con las variables `ADMIN_*` |
| `npm run reconciliar` | Aplica los respaldos pendientes cuando la base vuelve |
| `npm run cargar-demo` | Carga los datos de demostración si no están cargados |

## API

| Prefijo | Contenido |
|---|---|
| `/api/usuarios` | Registro, sesión, recuperación y perfil |
| `/api/perfiles` | Gestión de clientes, personal y distribuidores |
| `/api/facturacion` | Facturas, cierre mensual y cheques |
| `/api/pagos` | Medios de pago y pagos |
| `/api/solicitudes` | Solicitudes de dominio |
| `/api/soporte` | Tickets de soporte |
| `/api/migraciones` | Migración de datos legados |

## Contingencia

Si la base de datos cae al guardar, los datos se cifran y se agregan a `RUTA_RESPALDO`, y la API responde 202. Al volver la base, `npm run reconciliar` los aplica y conserva lo que no se pueda aplicar. El algoritmo (AES256, ChaCha20, Camellia256 o ARIA256) sale de la tabla `configuracion_cifrado` y un cambio aplica en menos de un minuto, sin reiniciar.

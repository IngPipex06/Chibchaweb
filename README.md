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
│   ├── scripts/          crear administrador y reconciliar respaldos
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

4. Crea el primer administrador, porque la gestión de personal ya exige uno. El rol debe existir en las semillas.

   ```sh
   cd backend
   ADMIN_CORREO=admin@ejemplo.com \
   ADMIN_CONTRASENA=una-clave-segura \
   ADMIN_NOMBRE="Nombre Apellido" \
   ADMIN_TIPO_DOCUMENTO=CC \
   ADMIN_DOCUMENTO=123456 \
   ADMIN_ROL="Administrador de Personal" \
   npm run crear-admin
   cd ..
   ```

5. Arranca la aplicación. Hay dos modos:

   - **Producción (un solo proceso).** Compila el frontend y arranca la aplicación; queda en `http://localhost:3000` (o el puerto de `PORT`), con la API en `/api` y las páginas en el resto de las rutas.

     ```sh
     npm run construir
     npm start
     ```

   - **Desarrollo.** En una terminal, `cd backend && npm run dev`; en otra, `cd frontend && npm run dev`. El frontend queda en `http://localhost:5173` y Vite reenvía `/api` al backend en `http://localhost:3000`. Si existe `frontend/dist`, el backend también lo sirve, pero los cambios del frontend solo se ven por Vite.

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

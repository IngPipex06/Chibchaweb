// Prueba los 25 gateways del mapeo contra una base creada con database/migraciones y semillas.
// Solo corre con PRUEBA_GATEWAYS=1 y DATABASE_URL apuntando a una base desechable.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';

const activa = process.env.PRUEBA_GATEWAYS === '1';

describe('gateways del mapeo O-R', { skip: !activa && 'requiere PRUEBA_GATEWAYS=1 y una base desechable' }, async () => {
	if (!activa) return;
	const { pool, enTransaccion } = await import('../../src/config/baseDeDatos.js');
	const g = async (ruta, nombre) => new (await import(`../../src/datos/gateways/${ruta}/${nombre}.js`))[nombre]();
	const { NivelDeServicio } = await import('../../src/dominio/soporte/NivelDeServicio.js');
	const { RolPermiso } = await import('../../src/datos/gateways/controlAcceso/RolPermiso.js');

	const usuarios = await g('controlAcceso', 'UsuarioGateway');
	const roles = await g('controlAcceso', 'RolGateway');
	const permisos = await g('controlAcceso', 'PermisoGateway');
	const rolPermisos = await g('controlAcceso', 'RolPermisoGateway');
	const titulares = await g('perfiles', 'TitularGateway');
	const clientes = await g('perfilesClientes', 'ClienteGateway');
	const empleados = await g('perfilesPersonal', 'EmpleadoGateway');
	const administradores = await g('perfilesPersonal', 'AdministradorGateway');
	const tecnicos = await g('perfilesPersonal', 'TecnicoDeSoporteGateway');
	const distribuidores = await g('perfilesDistribuidores', 'DistribuidorGateway');
	const facturas = await g('facturacion', 'FacturaGateway');
	const cierres = await g('facturacion', 'CierreMensualGateway');
	const comisiones = await g('facturacion', 'ComisionGateway');
	const cheques = await g('facturacion', 'ChequeGateway');
	const medios = await g('pagos', 'MedioDePagoGateway');
	const comprobantes = await g('pagos', 'ComprobanteDePagoGateway');
	const dominios = await g('solicitudes', 'DominioGateway');
	const solicitudes = await g('solicitudes', 'SolicitudDeDominioGateway');
	const tickets = await g('soporte', 'TicketGateway');
	const procesos = await g('migracion', 'ProcesoDeMigracionGateway');
	const historiales = await g('migracion', 'HistorialDeMigracionGateway');
	const puntos = await g('migracion', 'PuntoDeControlMigracionGateway');
	const entradas = await g('migracion', 'EntradaDeInconsistenciaGateway');
	const reglas = await g('migracion', 'ReglaIncumplidaGateway');
	const configuraciones = await g('respaldo', 'ConfiguracionCifradoGateway');

	after(() => pool.end());

	const ctx = {};

	test('control de acceso: rol, permiso, rol_permiso y usuario', async () => {
		const cliente = await roles.buscarPorNombre('Cliente');
		assert.equal(cliente.nombre, 'Cliente');
		ctx.rolCliente = cliente.id;
		const rolId = await roles.insertar({ nombre: 'Rol de prueba' });
		assert.equal(await roles.actualizar({ id: rolId, nombre: 'Rol cambiado' }), true);
		assert.equal((await roles.buscarPorId(rolId)).nombre, 'Rol cambiado');

		const permisoId = await permisos.insertar({ nombre: 'PermisoDePrueba', descripcion: 'x' });
		assert.equal(await permisos.actualizar({ id: permisoId, descripcion: 'y' }), true);
		assert.equal((await permisos.buscarPorId(permisoId)).descripcion, 'y');
		assert.equal(await rolPermisos.insertar({ rolId, permisoId }), true);
		assert.equal(await rolPermisos.insertar({ rolId, permisoId }), false);
		assert.deepEqual((await rolPermisos.listarPorRol(rolId)).map((f) => f.permisoId), [permisoId]);
		assert.deepEqual((await permisos.listarPorRol(rolId)).map((f) => f.id), [permisoId]);
		assert.equal(await rolPermisos.eliminar(rolId, permisoId), true);
		assert.equal((await rolPermisos.listarPorRol(rolId)).length, 0);
		const par = new RolPermiso({ rol: 'r', permiso: 'p' });
		assert.deepEqual([par.rol, par.permiso], ['r', 'p']);

		const usuarioId = await usuarios.insertar({ correo: 'cliente@prueba.co', contraseña: 'h', rolId: cliente.id });
		assert.equal((await usuarios.buscarPorCorreo('cliente@prueba.co')).id, usuarioId);
		assert.equal(await usuarios.actualizar({ id: usuarioId, preguntaSeguridad: '¿?' }), true);
		assert.equal((await usuarios.buscarPorId(usuarioId)).estado, 'Activo');
		ctx.usuarioCliente = usuarioId;
	});

	test('perfiles: titular, cliente y distribuidor', async () => {
		const titularId = await titulares.insertar({ usuarioId: ctx.usuarioCliente });
		assert.equal((await titulares.buscarPorCuenta(ctx.usuarioCliente)).id, titularId);
		assert.equal(await titulares.actualizar({ id: titularId }), false);
		assert.equal((await titulares.buscarPorId(titularId)).usuarioId, ctx.usuarioCliente);
		const fila = {
			id: titularId,
			nombreCompleto: 'Ana Prueba',
			tipoDocumento: 'CC',
			numeroDocumento: '100',
			tipoDePaquete: 'Chibcha-Oro',
			periodicidadDePago: 'Mensual',
			fechaNacimiento: '1990-05-01',
		};
		assert.equal(await clientes.insertar(fila), titularId);
		assert.equal((await clientes.buscarPorNumeroDocumento('100')).nombreCompleto, 'Ana Prueba');
		assert.equal((await clientes.buscarPorId(titularId)).fechaNacimiento, '1990-05-01');
		assert.equal(await clientes.actualizar({ id: titularId, teléfono: '300' }), true);
		assert.equal((await clientes.listar('cliente@prueba')).length, 1);
		assert.equal((await clientes.listar('nadie')).length, 0);
		ctx.cliente = titularId;

		const rolDist = await roles.buscarPorNombre('Distribuidor');
		const u = await usuarios.insertar({ correo: 'dist@prueba.co', contraseña: 'h', rolId: rolDist.id });
		const t = await titulares.insertar({ usuarioId: u });
		await distribuidores.insertar({ id: t, razónSocial: 'Dist SA', nit: '900', categoría: 'Básico', comisiónAplicable: 10 });
		assert.equal(await distribuidores.actualizar({ id: t, categoría: 'Premium', comisiónAplicable: 15 }), true);
		const d = await distribuidores.buscarPorId(t);
		assert.equal(d.comisiónAplicable, 15);
		assert.equal((await distribuidores.listar('Dist')).length, 1);
		assert.deepEqual((await distribuidores.listarActivosSinComisión('2026-11')).map((f) => f.id), [t]);
		ctx.distribuidor = t;
		ctx.usuarioDist = u;
	});

	test('personal: empleado, administrador y técnico', async () => {
		const rol = await roles.buscarPorNombre('Técnico de Soporte');
		const u1 = await usuarios.insertar({ correo: 'tec@prueba.co', contraseña: 'h', rolId: rol.id });
		const e1 = await empleados.insertar({ nombreCompleto: 'Tito', tipoDocumento: 'CC', numeroDocumento: '200', usuarioId: u1 });
		assert.equal((await empleados.buscarPorCuenta(u1)).id, e1);
		assert.equal(await empleados.actualizar({ id: e1, cargo: 'Técnico' }), true);
		assert.equal((await empleados.buscarPorId(e1)).cargo, 'Técnico');
		assert.equal((await empleados.listar('tec@')).length, 1);
		await tecnicos.insertar({ id: e1, nivelDeServicio: 'Nivel1' });
		assert.deepEqual((await tecnicos.listarPorNivel(NivelDeServicio.Nivel1)).map((f) => f.id), [e1]);
		assert.equal((await tecnicos.listarPorNivel(NivelDeServicio.Nivel2)).length, 0);
		assert.equal(await tecnicos.actualizar({ id: e1, nivelDeServicio: 'Nivel2' }), true);
		assert.equal((await tecnicos.buscarPorId(e1)).nivelDeServicio, 'Nivel2');
		ctx.tecnico = e1;

		const rolAdmin = await roles.buscarPorNombre('Administrador de Clientes');
		const u2 = await usuarios.insertar({ correo: 'adm@prueba.co', contraseña: 'h', rolId: rolAdmin.id });
		const e2 = await empleados.insertar({ nombreCompleto: 'Ada', tipoDocumento: 'CC', numeroDocumento: '201', usuarioId: u2 });
		assert.equal(await administradores.insertar({ id: e2 }), e2);
		assert.equal((await administradores.buscarPorId(e2)).id, e2);
		ctx.admin = e2;
		assert.equal(await usuarios.inhabilitar(u2), true);
		assert.equal((await usuarios.buscarPorId(u2)).estado, 'Inhabilitado');
	});

	test('solicitudes: dominio y solicitud de dominio', async () => {
		const dom = await dominios.insertar({ nombre: 'ana.co', clienteId: ctx.cliente, fechaRegistro: '2026-11-01' });
		assert.equal((await dominios.buscarPorNombre('ana.co')).id, dom);
		assert.equal(await dominios.actualizar({ id: dom, distribuidorId: ctx.distribuidor, fechaAsignación: '2026-11-02' }), true);
		assert.equal((await dominios.buscarPorId(dom)).fechaAsignación, '2026-11-02');
		assert.equal((await dominios.listarPorCliente(ctx.cliente)).length, 1);
		assert.equal((await dominios.listarPorDistribuidor(ctx.distribuidor)).length, 1);
		const sol = await solicitudes.insertar({
			clienteId: ctx.cliente,
			nombreDominioSolicitado: 'ana',
			extension: '.co',
			fechaSolicitud: '2026-11-01',
		});
		assert.equal(await solicitudes.actualizar({ id: sol, estado: 'Enviada', dominioId: dom }), true);
		assert.equal((await solicitudes.buscarPorId(sol)).estado, 'Enviada');
		assert.deepEqual((await solicitudes.listarPorCliente(ctx.cliente)).map((f) => f.id), [sol]);
		ctx.dominio = dom;
	});

	test('facturación: factura, cierre, comisión y cheque', async () => {
		assert.equal(await facturas.siguienteNúmero(), 'FAC-000001');
		const f = await facturas.insertar({
			titularPagadorId: ctx.cliente,
			número: 'FAC-000001',
			fechaEmisión: '2026-11-01',
			fechaVencimiento: '2026-12-01',
			período: '2026-11',
			monto: 120000.5,
		});
		assert.equal(await facturas.siguienteNúmero(), 'FAC-000002');
		assert.equal((await facturas.buscarPorId(f)).monto, 120000.5);
		assert.equal((await facturas.listarPorCobrar()).length, 1);
		assert.equal((await facturas.listarPorTitular(ctx.cliente)).length, 1);
		ctx.factura = f;

		const c = await cierres.insertar({ período: '2026-11' });
		assert.equal((await cierres.buscarPorPeríodo('2026-11')).id, c);
		assert.equal(await cierres.actualizar({ id: c, fechaEjecución: '2026-12-01' }), true);
		assert.equal((await cierres.buscarPorId(c)).fechaEjecución, '2026-12-01');
		const com = await comisiones.insertar({
			cierreMensualId: c,
			distribuidorId: ctx.distribuidor,
			monto: 1500,
			porcentajeAplicado: 15,
			período: '2026-11',
		});
		assert.equal(await comisiones.actualizar({ id: com, monto: 1600 }), true);
		assert.equal((await comisiones.buscarPorId(com)).monto, 1600);
		assert.deepEqual((await comisiones.listarPorCierre(c)).map((x) => x.id), [com]);
		assert.equal((await distribuidores.listarActivosSinComisión('2026-11')).length, 0);
		const ch = await cheques.insertar({ comisionId: com, número: 'CH-1', monto: 1600, fechaGeneración: '2026-12-01' });
		assert.equal((await cheques.buscarPorComisión(com)).id, ch);
		assert.equal(await cheques.actualizar({ id: ch, número: 'CH-2' }), true);
		assert.equal((await cheques.buscarPorId(ch)).número, 'CH-2');
	});

	test('pagos: medio de pago y comprobante', async () => {
		const m = await medios.insertar({
			titularId: ctx.cliente,
			tipoTarjeta: 'Visa',
			numeroEnmascarado: '************1111',
			fechaExpiración: '2028-01-31',
		});
		assert.equal((await medios.listarPorTitular(ctx.cliente)).length, 1);
		assert.equal(await medios.actualizar({ id: m, fechaExpiración: '2029-01-31' }), true);
		const cp = await comprobantes.insertar({ facturaId: ctx.factura, medioDePagoId: m, monto: 120000.5, fecha: '2026-11-05', estado: 'Exitoso' });
		assert.equal(await comprobantes.actualizar({ id: cp, estado: 'Fallido' }), true);
		assert.equal((await comprobantes.buscarPorId(cp)).estado, 'Fallido');
		assert.equal((await comprobantes.listarPorFactura(ctx.factura)).length, 1);
		assert.equal((await comprobantes.listarPorTitular(ctx.cliente)).length, 1);
		assert.equal(await medios.inactivar(m), true);
		assert.equal((await medios.buscarPorId(m)).estado, 'Inactiva');
		assert.equal((await medios.listarPorTitular(ctx.cliente)).length, 0);
	});

	test('soporte: ticket', async () => {
		const ahora = new Date();
		const t = await tickets.insertar({
			solicitanteId: ctx.cliente,
			dominioId: ctx.dominio,
			descripción: 'No carga',
			prioridad: 'Alta',
			fechaCreación: ahora,
			fechaInicioSLA: ahora,
		});
		assert.equal((await tickets.listarPorNivel(NivelDeServicio.Nivel1)).length, 1);
		assert.equal((await tickets.listarPorSolicitante(ctx.cliente)).length, 1);
		assert.equal(await tickets.actualizar({ id: t, tecnicoAsignadoId: ctx.tecnico, estado: 'EnProgreso' }), true);
		assert.equal((await tickets.listarPorTécnico(ctx.tecnico)).length, 1);
		assert.equal((await tickets.buscarPorId(t)).estado, 'EnProgreso');
	});

	test('migración: proceso, historial, puntos, entradas y reglas', async () => {
		const p = await procesos.insertar({
			fechaEjecución: '2026-12-01',
			nombreArchivo: 'legado.csv',
			administradorId: ctx.admin,
			posicionActual: 0,
			registrosMigrados: 0,
			duplicadosOmitidos: 0,
		});
		assert.equal(await procesos.actualizar({ id: p, estado: 'Pausado', posicionActual: 10 }), true);
		assert.equal((await procesos.buscarPorId(p)).estado, 'Pausado');
		const h = await historiales.insertar({ procesoMigracionId: p });
		assert.equal((await historiales.buscarPorProceso(p)).id, h);
		assert.equal((await historiales.buscarPorId(h)).procesoMigracionId, p);
		assert.equal(await historiales.actualizar({ id: h, procesoMigracionId: p }), true);
		const punto = (posicion) => ({ historialId: h, posicion, fecha: '2026-12-01', registrosMigrados: posicion, duplicadosOmitidos: 0, huellaArchivo: 'a'.repeat(64) });
		const p1 = await puntos.insertar(punto(5));
		const p2 = await puntos.insertar(punto(10));
		assert.equal((await puntos.buscarÚltimo(h)).id, p2);
		assert.deepEqual((await puntos.listarPorHistorial(h)).map((x) => x.id), [p1, p2]);
		assert.equal(await puntos.actualizar({ id: p1, duplicadosOmitidos: 1 }), true);
		assert.equal((await puntos.buscarPorId(p1)).duplicadosOmitidos, 1);
		assert.equal(await puntos.eliminar(p2), true);
		assert.equal((await puntos.buscarÚltimo(h)).id, p1);

		const e = await entradas.insertar({ procesoMigracionId: p, registroOriginal: 'x;y', motivo: 'Formato', fecha: '2026-12-01', numeroDeLinea: 3 });
		assert.equal(await entradas.actualizar({ id: e, motivo: 'Esquema' }), true);
		assert.equal((await entradas.buscarPorId(e)).motivo, 'Esquema');
		assert.equal((await entradas.listarPorProceso(p)).length, 1);
		const r = await reglas.insertar({ entradaId: e, regla: 'correo' });
		assert.equal(await reglas.actualizar({ id: r, regla: 'tarjeta' }), true);
		assert.equal((await reglas.buscarPorId(r)).regla, 'tarjeta');
		assert.equal((await reglas.listarPorEntrada(e)).length, 1);
		assert.equal(await reglas.eliminar(r), true);
		assert.equal((await reglas.listarPorEntrada(e)).length, 0);
	});

	test('respaldo: configuración de cifrado', async () => {
		const actual = await configuraciones.buscarVigente();
		const id = actual?.id ?? (await configuraciones.insertar({ algoritmoActivo: 'AES256' }));
		assert.equal(await configuraciones.actualizar({ id, algoritmoActivo: 'ARIA256' }), true);
		assert.equal((await configuraciones.buscarVigente()).algoritmoActivo, 'ARIA256');
		assert.equal((await configuraciones.buscarPorId(id)).algoritmoActivo, 'ARIA256');
	});

	test('enTransaccion: los gateways usan la transacción y el error la revierte', async () => {
		await assert.rejects(
			enTransaccion(async () => {
				await roles.insertar({ nombre: 'Rol revertido' });
				throw new Error('falla a propósito');
			}),
			/falla a propósito/,
		);
		assert.equal(await roles.buscarPorNombre('Rol revertido'), null);
		await enTransaccion(async () => roles.insertar({ nombre: 'Rol confirmado' }));
		assert.notEqual(await roles.buscarPorNombre('Rol confirmado'), null);
	});
});

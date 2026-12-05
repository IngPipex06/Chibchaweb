INSERT INTO rol ("nombre") VALUES
	('Cliente'),
	('Distribuidor'),
	('Técnico de Soporte'),
	('Administrador de Clientes'),
	('Administrador de Personal'),
	('Administrador de Canales');

INSERT INTO permiso ("nombre", "descripcion") VALUES
	('GestionarPerfilDeClientes', 'Alta, edición, inhabilitación y consulta de clientes'),
	('GestionarPerfilDePersonalInterno', 'Alta, edición, inhabilitación y consulta del personal interno'),
	('GestionarPerfilDeDistribuidores', 'Alta, edición, inhabilitación y consulta de distribuidores'),
	('GenerarFactura', 'Emisión de la factura de un titular'),
	('EjecutarCobros', 'Cobro de las facturas pendientes'),
	('EjecutarCierreMensual', 'Cierre mensual de distribuidores'),
	('MigrarDatosLegados', 'Migración de datos del sistema legado'),
	('SolicitarDominio', 'Solicitud de un dominio'),
	('GestionarAreaDePagos', 'Medios de pago y comprobantes del titular'),
	('EnviarSolicitudDeSoporte', 'Solicitud de soporte sobre un sitio'),
	('GestionarSolicitudesDeSoporte', 'Atención de las solicitudes de soporte');

INSERT INTO rol_permiso ("rolId", "permisoId")
SELECT r."id", p."id"
FROM (VALUES
	('Administrador de Clientes', 'GestionarPerfilDeClientes'),
	('Administrador de Personal', 'GestionarPerfilDePersonalInterno'),
	('Administrador de Canales', 'GestionarPerfilDeDistribuidores'),
	('Administrador de Clientes', 'GenerarFactura'),
	('Administrador de Personal', 'GenerarFactura'),
	('Administrador de Canales', 'GenerarFactura'),
	('Administrador de Clientes', 'EjecutarCobros'),
	('Administrador de Personal', 'EjecutarCobros'),
	('Administrador de Canales', 'EjecutarCobros'),
	('Administrador de Clientes', 'EjecutarCierreMensual'),
	('Administrador de Personal', 'EjecutarCierreMensual'),
	('Administrador de Canales', 'EjecutarCierreMensual'),
	('Administrador de Clientes', 'MigrarDatosLegados'),
	('Administrador de Personal', 'MigrarDatosLegados'),
	('Administrador de Canales', 'MigrarDatosLegados'),
	('Cliente', 'SolicitarDominio'),
	('Cliente', 'GestionarAreaDePagos'),
	('Cliente', 'EnviarSolicitudDeSoporte'),
	('Distribuidor', 'GestionarAreaDePagos'),
	('Técnico de Soporte', 'GestionarSolicitudesDeSoporte')
) AS rp ("rol", "permiso")
JOIN rol r ON r."nombre" = rp."rol"
JOIN permiso p ON p."nombre" = rp."permiso";

INSERT INTO configuracion_cifrado ("algoritmoActivo") VALUES ('AES256');

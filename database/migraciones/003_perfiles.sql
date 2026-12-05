CREATE TABLE titular (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"usuarioId" UUID NOT NULL UNIQUE REFERENCES usuario (id)
);

CREATE TABLE cliente (
	"id" UUID PRIMARY KEY REFERENCES titular (id),
	"nombreCompleto" VARCHAR(255) NOT NULL,
	"tipoDocumento" VARCHAR(50) NOT NULL,
	"numeroDocumento" VARCHAR(50) NOT NULL UNIQUE,
	"teléfono" VARCHAR(30),
	"fechaNacimiento" DATE,
	"tipoDePaquete" tipo_de_paquete_hosting NOT NULL,
	"periodicidadDePago" periodicidad_de_pago NOT NULL,
	"direccionCalle" VARCHAR(255),
	"direccionCiudad" VARCHAR(100),
	"direccionDepartamentoOPais" VARCHAR(100),
	"direccionCodigoPostal" VARCHAR(20)
);

CREATE TABLE distribuidor (
	"id" UUID PRIMARY KEY REFERENCES titular (id),
	"razónSocial" VARCHAR(255) NOT NULL,
	"nit" VARCHAR(50) NOT NULL UNIQUE,
	"categoría" categoria_distribuidor NOT NULL,
	"comisiónAplicable" NUMERIC(5,2) NOT NULL,
	"datosDeContacto" VARCHAR(255)
);

CREATE TABLE empleado (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"nombreCompleto" VARCHAR(255) NOT NULL,
	"tipoDocumento" VARCHAR(50) NOT NULL,
	"cargo" VARCHAR(100),
	"teléfono" VARCHAR(30),
	"usuarioId" UUID NOT NULL UNIQUE REFERENCES usuario (id),
	"numeroDocumento" VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE administrador (
	"id" UUID PRIMARY KEY REFERENCES empleado (id)
);

CREATE TABLE tecnico_de_soporte (
	"id" UUID PRIMARY KEY REFERENCES empleado (id),
	"nivelDeServicio" nivel_de_servicio NOT NULL
);

CREATE TABLE rol (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"nombre" VARCHAR(100) NOT NULL
);

CREATE TABLE permiso (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"nombre" VARCHAR(100) NOT NULL,
	"descripcion" VARCHAR(255)
);

CREATE TABLE rol_permiso (
	"rolId" UUID NOT NULL REFERENCES rol (id),
	"permisoId" UUID NOT NULL REFERENCES permiso (id),
	PRIMARY KEY ("rolId", "permisoId")
);

CREATE TABLE usuario (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"correo" VARCHAR(255) NOT NULL UNIQUE,
	"contraseña" VARCHAR(255) NOT NULL,
	"estado" estado_usuario NOT NULL DEFAULT 'Activo',
	"preguntaSeguridad" VARCHAR(255),
	"respuestaSeguridad" VARCHAR(255),
	"rolId" UUID NOT NULL REFERENCES rol (id)
);

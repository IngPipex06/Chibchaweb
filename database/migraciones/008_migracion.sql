CREATE TABLE proceso_de_migracion (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"fechaEjecución" DATE NOT NULL,
	"estado" estado_migracion NOT NULL DEFAULT 'EnProgreso',
	"nombreArchivo" VARCHAR(255) NOT NULL,
	"administradorId" UUID NOT NULL REFERENCES administrador (id),
	"posicionActual" INTEGER NOT NULL,
	"registrosMigrados" INTEGER NOT NULL,
	"duplicadosOmitidos" INTEGER NOT NULL
);

CREATE TABLE historial_de_migracion (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"procesoMigracionId" UUID NOT NULL REFERENCES proceso_de_migracion (id)
);

CREATE TABLE punto_de_control_migracion (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"historialId" UUID NOT NULL REFERENCES historial_de_migracion (id),
	"posicion" INTEGER NOT NULL,
	"fecha" DATE NOT NULL,
	"registrosMigrados" INTEGER NOT NULL,
	"duplicadosOmitidos" INTEGER NOT NULL,
	"huellaArchivo" VARCHAR(64) NOT NULL
);

CREATE TABLE entrada_de_inconsistencia (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"procesoMigracionId" UUID NOT NULL REFERENCES proceso_de_migracion (id),
	"registroOriginal" TEXT NOT NULL,
	"motivo" VARCHAR(255) NOT NULL,
	"fecha" DATE NOT NULL,
	"numeroDeLinea" INTEGER NOT NULL
);

CREATE TABLE regla_incumplida (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"entradaId" UUID NOT NULL REFERENCES entrada_de_inconsistencia (id),
	"regla" VARCHAR(255) NOT NULL
);

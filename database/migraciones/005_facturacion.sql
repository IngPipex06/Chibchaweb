CREATE TABLE factura (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"titularPagadorId" UUID NOT NULL REFERENCES titular (id),
	"número" VARCHAR(50) NOT NULL,
	"fechaEmisión" DATE NOT NULL,
	"período" CHAR(7) NOT NULL,
	"monto" NUMERIC(12,2) NOT NULL,
	"estado" estado_factura NOT NULL DEFAULT 'Pendiente',
	"fechaVencimiento" DATE NOT NULL
);

CREATE TABLE cierre_mensual (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"período" CHAR(7) NOT NULL UNIQUE,
	"fechaEjecución" DATE
);

CREATE TABLE comision (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"cierreMensualId" UUID NOT NULL REFERENCES cierre_mensual (id),
	"distribuidorId" UUID NOT NULL REFERENCES distribuidor (id),
	"monto" NUMERIC(12,2) NOT NULL,
	"porcentajeAplicado" NUMERIC(5,2) NOT NULL,
	"período" CHAR(7) NOT NULL
);

CREATE TABLE cheque (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"comisionId" UUID NOT NULL UNIQUE REFERENCES comision (id),
	"número" VARCHAR(50) NOT NULL,
	"monto" NUMERIC(12,2) NOT NULL,
	"fechaGeneración" DATE NOT NULL
);

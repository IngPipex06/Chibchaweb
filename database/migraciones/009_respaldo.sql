CREATE TABLE configuracion_cifrado (
	"id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	"algoritmoActivo" algoritmo_de_cifrado NOT NULL
);

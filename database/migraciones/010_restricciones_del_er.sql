-- Restricciones que el modelo entidad-relación pide en sus notas y que las migraciones anteriores no tenían.

-- ON DELETE de las claves foráneas
ALTER TABLE medio_de_pago DROP CONSTRAINT "medio_de_pago_titularId_fkey",
	ADD CONSTRAINT "medio_de_pago_titularId_fkey" FOREIGN KEY ("titularId") REFERENCES titular (id) ON DELETE CASCADE;
ALTER TABLE rol_permiso DROP CONSTRAINT "rol_permiso_rolId_fkey",
	ADD CONSTRAINT "rol_permiso_rolId_fkey" FOREIGN KEY ("rolId") REFERENCES rol (id) ON DELETE CASCADE;
ALTER TABLE rol_permiso DROP CONSTRAINT "rol_permiso_permisoId_fkey",
	ADD CONSTRAINT "rol_permiso_permisoId_fkey" FOREIGN KEY ("permisoId") REFERENCES permiso (id) ON DELETE CASCADE;
ALTER TABLE historial_de_migracion DROP CONSTRAINT "historial_de_migracion_procesoMigracionId_fkey",
	ADD CONSTRAINT "historial_de_migracion_procesoMigracionId_fkey" FOREIGN KEY ("procesoMigracionId") REFERENCES proceso_de_migracion (id) ON DELETE CASCADE;
ALTER TABLE punto_de_control_migracion DROP CONSTRAINT "punto_de_control_migracion_historialId_fkey",
	ADD CONSTRAINT "punto_de_control_migracion_historialId_fkey" FOREIGN KEY ("historialId") REFERENCES historial_de_migracion (id) ON DELETE CASCADE;
ALTER TABLE regla_incumplida DROP CONSTRAINT "regla_incumplida_entradaId_fkey",
	ADD CONSTRAINT "regla_incumplida_entradaId_fkey" FOREIGN KEY ("entradaId") REFERENCES entrada_de_inconsistencia (id) ON DELETE CASCADE;
ALTER TABLE dominio DROP CONSTRAINT "dominio_distribuidorId_fkey",
	ADD CONSTRAINT "dominio_distribuidorId_fkey" FOREIGN KEY ("distribuidorId") REFERENCES distribuidor (id) ON DELETE SET NULL;
ALTER TABLE comision DROP CONSTRAINT "comision_cierreMensualId_fkey",
	ADD CONSTRAINT "comision_cierreMensualId_fkey" FOREIGN KEY ("cierreMensualId") REFERENCES cierre_mensual (id) ON DELETE RESTRICT;
ALTER TABLE entrada_de_inconsistencia DROP CONSTRAINT "entrada_de_inconsistencia_procesoMigracionId_fkey",
	ADD CONSTRAINT "entrada_de_inconsistencia_procesoMigracionId_fkey" FOREIGN KEY ("procesoMigracionId") REFERENCES proceso_de_migracion (id) ON DELETE RESTRICT;

-- Valor por defecto
ALTER TABLE dominio ALTER COLUMN "fechaRegistro" SET DEFAULT CURRENT_DATE;

-- UNIQUE
ALTER TABLE factura ADD UNIQUE ("número");
ALTER TABLE factura ADD UNIQUE ("titularPagadorId", "período");
ALTER TABLE comision ADD UNIQUE ("distribuidorId", "período");
ALTER TABLE historial_de_migracion ADD UNIQUE ("procesoMigracionId");
ALTER TABLE empleado DROP CONSTRAINT "empleado_numeroDocumento_key",
	ADD UNIQUE ("tipoDocumento", "numeroDocumento");

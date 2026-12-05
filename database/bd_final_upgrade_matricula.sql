-- ============================================================================
-- Migración NO destructiva: solicitudes de matrícula con aprobación docente.
-- Añade la columna solicitud.id_seccion, su llave foránea y amplía el CHECK
-- de tipo para aceptar 'MATRICULA'. No elimina tablas ni datos existentes.
-- Autor: Russ Jack Tapia Apaza
-- Motor: MySQL 8.0+
-- ============================================================================
USE bd_final;

-- 1) Columna id_seccion (idempotente).
SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'solicitud'
      AND COLUMN_NAME = 'id_seccion'
);
SET @sql = IF(@col_exists = 0,
    'ALTER TABLE solicitud ADD COLUMN id_seccion INT NULL AFTER id_matricula',
    'SELECT ''La columna solicitud.id_seccion ya existe.'' AS aviso');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2) Llave foránea hacia seccion (idempotente).
SET @fk_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'solicitud'
      AND CONSTRAINT_NAME = 'fk_solicitud_seccion'
      AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @sql = IF(@fk_exists = 0,
    'ALTER TABLE solicitud ADD CONSTRAINT fk_solicitud_seccion FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion) ON DELETE SET NULL',
    'SELECT ''La llave fk_solicitud_seccion ya existe.'' AS aviso');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) CHECK de tipo: se reemplaza para incluir MATRICULA (idempotente).
SET @chk_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'solicitud'
      AND CONSTRAINT_NAME = 'chk_solicitud_tipo'
);
SET @sql = IF(@chk_exists > 0,
    'ALTER TABLE solicitud DROP CHECK chk_solicitud_tipo',
    'SELECT ''chk_solicitud_tipo no existe; se creará.'' AS aviso');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

ALTER TABLE solicitud
    ADD CONSTRAINT chk_solicitud_tipo
    CHECK (tipo IN ('CAMBIO_HORARIO','RECTIFICACION_CURSO','MATRICULA'));

-- 4) Verificación rápida.
SELECT
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'solicitud' AND COLUMN_NAME = 'id_seccion') AS columna_id_seccion,
    (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'solicitud'
       AND CONSTRAINT_NAME = 'fk_solicitud_seccion') AS llave_fk_solicitud_seccion,
    (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'solicitud'
       AND CONSTRAINT_NAME = 'chk_solicitud_tipo') AS check_tipo;

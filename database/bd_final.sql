-- ============================================================================
-- Script de Base de Datos MySQL: Sistema de Gestión Académica (bd_final)
-- Basado en el Modelo Entidad-Relación (9 tablas académicas + 2 tablas de horarios/solicitudes)
-- Autor: Russ Jack Tapia Apaza
-- Unidad Didáctica: Desarrollo de Interfaces 3 - IDAT
-- Motor: MySQL 8.0+ (InnoDB / utf8mb4)
-- ============================================================================

-- ADVERTENCIA: este script reconstruye la base y elimina los datos anteriores.
-- Haz una copia de seguridad antes de ejecutarlo si bd_final ya contiene información.
DROP DATABASE IF EXISTS bd_final;
CREATE DATABASE bd_final
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE bd_final;

-- 1. Tabla: rol
CREATE TABLE rol (
    id_rol INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(50) NOT NULL UNIQUE,
    descripcion TEXT
) ENGINE=InnoDB;

-- 2. Tabla: usuario
CREATE TABLE usuario (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    dni VARCHAR(8) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    estado TINYINT(1) NOT NULL DEFAULT 1,
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_rol INT NOT NULL,
    CONSTRAINT fk_usuario_rol
        FOREIGN KEY (id_rol) REFERENCES rol(id_rol)
) ENGINE=InnoDB;

-- 3. Tabla: docente
CREATE TABLE docente (
    id_docente INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    especialidad VARCHAR(150) NOT NULL,
    grado_academico VARCHAR(100) NOT NULL,
    telefono VARCHAR(20),
    CONSTRAINT fk_docente_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Tabla: alumno
CREATE TABLE alumno (
    id_alumno INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL UNIQUE,
    dni_apoderado VARCHAR(8),
    telefono VARCHAR(20),
    fecha_nacimiento DATE,
    CONSTRAINT fk_alumno_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Tabla: seccion
CREATE TABLE seccion (
    id_seccion INT AUTO_INCREMENT PRIMARY KEY,
    nombre_seccion VARCHAR(50) NOT NULL,
    periodo_academico VARCHAR(20) NOT NULL,
    capacidad_maxima INT NOT NULL DEFAULT 30,
    estado TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT chk_seccion_capacidad CHECK (capacidad_maxima > 0)
) ENGINE=InnoDB;

-- 6. Tabla: curso
CREATE TABLE curso (
    id_curso INT AUTO_INCREMENT PRIMARY KEY,
    id_seccion INT NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    estado TINYINT(1) NOT NULL DEFAULT 1,
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_curso_seccion
        FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion)
) ENGINE=InnoDB;

-- 7. Tabla: asignacion_curso
CREATE TABLE asignacion_curso (
    id_asignacion INT AUTO_INCREMENT PRIMARY KEY,
    id_docente INT NOT NULL,
    id_curso INT NOT NULL,
    estado TINYINT(1) NOT NULL DEFAULT 1,
    fecha_asignacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_docente_curso UNIQUE (id_docente, id_curso),
    CONSTRAINT fk_asignacion_docente
        FOREIGN KEY (id_docente) REFERENCES docente(id_docente)
        ON DELETE CASCADE,
    CONSTRAINT fk_asignacion_curso
        FOREIGN KEY (id_curso) REFERENCES curso(id_curso)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Tabla: matricula
CREATE TABLE matricula (
    id_matricula INT AUTO_INCREMENT PRIMARY KEY,
    id_alumno INT NOT NULL,
    id_seccion INT NOT NULL,
    fecha_matricula DATE NOT NULL,
    estado TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT uk_alumno_seccion UNIQUE (id_alumno, id_seccion),
    CONSTRAINT fk_matricula_alumno
        FOREIGN KEY (id_alumno) REFERENCES alumno(id_alumno)
        ON DELETE CASCADE,
    CONSTRAINT fk_matricula_seccion
        FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Tabla: nota_curso (Máximo 3 evaluaciones por alumno y curso)
CREATE TABLE nota_curso (
    id_nota INT AUTO_INCREMENT PRIMARY KEY,
    id_curso INT NOT NULL,
    id_alumno INT NOT NULL,
    nombre_evaluacion VARCHAR(100) NOT NULL,
    calificacion DECIMAL(5,2) NOT NULL,
    ponderacion DECIMAL(5,2) NOT NULL,
    fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_nota_curso
        FOREIGN KEY (id_curso) REFERENCES curso(id_curso)
        ON DELETE CASCADE,
    CONSTRAINT fk_nota_alumno
        FOREIGN KEY (id_alumno) REFERENCES alumno(id_alumno)
        ON DELETE CASCADE,
    CONSTRAINT uk_nota_evaluacion UNIQUE (id_curso, id_alumno, nombre_evaluacion),
    CONSTRAINT chk_nota_calificacion CHECK (calificacion BETWEEN 0 AND 20),
    CONSTRAINT chk_nota_ponderacion CHECK (ponderacion BETWEEN 1 AND 100)
) ENGINE=InnoDB;

-- 10. Tabla: horario_curso
CREATE TABLE horario_curso (
    id_horario INT AUTO_INCREMENT PRIMARY KEY,
    id_curso INT NOT NULL,
    dia_semana VARCHAR(10) NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    aula VARCHAR(80),
    estado TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT uk_horario_curso UNIQUE (id_curso, dia_semana, hora_inicio, hora_fin),
    CONSTRAINT fk_horario_curso
        FOREIGN KEY (id_curso) REFERENCES curso(id_curso)
        ON DELETE CASCADE,
    CONSTRAINT chk_horario_dia CHECK (dia_semana IN ('LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO','DOMINGO')),
    CONSTRAINT chk_horario_rango CHECK (hora_inicio < hora_fin)
) ENGINE=InnoDB;

-- 11. Tabla: solicitud (matrículas, cambios de horario y rectificaciones de curso)
CREATE TABLE solicitud (
    id_solicitud INT AUTO_INCREMENT PRIMARY KEY,
    tipo VARCHAR(30) NOT NULL,
    estado VARCHAR(15) NOT NULL DEFAULT 'PENDIENTE',
    id_solicitante INT NOT NULL,
    id_curso INT,
    id_curso_destino INT,
    id_matricula INT,
    id_seccion INT,
    id_horario INT,
    dia_semana VARCHAR(10),
    hora_inicio TIME,
    hora_fin TIME,
    aula VARCHAR(80),
    motivo TEXT NOT NULL,
    comentario_revision TEXT,
    id_revisor INT,
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_revision TIMESTAMP NULL,
    CONSTRAINT fk_solicitud_usuario
        FOREIGN KEY (id_solicitante) REFERENCES usuario(id_usuario),
    CONSTRAINT fk_solicitud_curso
        FOREIGN KEY (id_curso) REFERENCES curso(id_curso) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_curso_destino
        FOREIGN KEY (id_curso_destino) REFERENCES curso(id_curso) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_matricula
        FOREIGN KEY (id_matricula) REFERENCES matricula(id_matricula) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_seccion
        FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_horario
        FOREIGN KEY (id_horario) REFERENCES horario_curso(id_horario) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_revisor
        FOREIGN KEY (id_revisor) REFERENCES usuario(id_usuario),
    CONSTRAINT chk_solicitud_tipo CHECK (tipo IN ('CAMBIO_HORARIO','RECTIFICACION_CURSO','MATRICULA')),
    CONSTRAINT chk_solicitud_estado CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA'))
) ENGINE=InnoDB;

-- ============================================================================
-- Datos Semilla (Roles, Secciones)
-- Nota: Los usuarios, docentes, alumnos, cursos, asignaciones, matrículas y
-- notas iniciales también son sembrados con hash BCrypt real por DataInitializer.
-- ============================================================================
INSERT INTO rol (nombre_rol, descripcion) VALUES
('ADMIN', 'Administrador del sistema con acceso C/R/A/E a todos los formularios'),
('DOCENTE', 'Docente con acceso a consultar cursos/alumnos y gestionar hasta 3 notas por curso'),
('ALUMNO', 'Estudiante con acceso a consultar sus cursos matriculados y calificaciones');

INSERT INTO seccion (nombre_seccion, periodo_academico, capacidad_maxima, estado) VALUES
('5to Ciclo - Turno Noche A', '2026-II', 35, 1),
('4to Ciclo - Turno Noche B', '2026-II', 30, 1);

-- ============================================================================
-- Reglas de integridad para inserciones directas desde MySQL Workbench.
-- La API también valida estas reglas y bloquea el curso al registrar notas.
-- ============================================================================
DELIMITER $$

CREATE TRIGGER trg_nota_curso_limite_insert
BEFORE INSERT ON nota_curso
FOR EACH ROW
BEGIN
    DECLARE total_evaluaciones INT DEFAULT 0;
    DECLARE total_ponderacion DECIMAL(6,2) DEFAULT 0.00;

    SELECT COUNT(*), COALESCE(SUM(ponderacion), 0)
      INTO total_evaluaciones, total_ponderacion
      FROM nota_curso
     WHERE id_curso = NEW.id_curso
       AND id_alumno = NEW.id_alumno;

    IF total_evaluaciones >= 3 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Maximo 3 evaluaciones por alumno y curso';
    END IF;

    IF total_ponderacion + NEW.ponderacion > 100 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'La suma de ponderaciones no puede superar 100';
    END IF;
END$$

CREATE TRIGGER trg_nota_curso_limite_update
BEFORE UPDATE ON nota_curso
FOR EACH ROW
BEGIN
    DECLARE total_ponderacion DECIMAL(6,2) DEFAULT 0.00;

    SELECT COALESCE(SUM(ponderacion), 0)
      INTO total_ponderacion
      FROM nota_curso
     WHERE id_curso = NEW.id_curso
       AND id_alumno = NEW.id_alumno
       AND id_nota <> OLD.id_nota;

    IF total_ponderacion + NEW.ponderacion > 100 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'La suma de ponderaciones no puede superar 100';
    END IF;
END$$

DELIMITER ;

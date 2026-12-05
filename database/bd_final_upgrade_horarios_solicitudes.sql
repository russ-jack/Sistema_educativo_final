-- Migración NO destructiva: añade horarios y solicitudes a una bd_final existente.
-- No elimina ni recrea ninguna de las nueve tablas originales.
USE bd_final;

CREATE TABLE IF NOT EXISTS horario_curso (
    id_horario INT AUTO_INCREMENT PRIMARY KEY,
    id_curso INT NOT NULL,
    dia_semana VARCHAR(10) NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    aula VARCHAR(80),
    estado TINYINT(1) NOT NULL DEFAULT 1,
    CONSTRAINT uk_horario_curso UNIQUE (id_curso, dia_semana, hora_inicio, hora_fin),
    CONSTRAINT fk_horario_curso
        FOREIGN KEY (id_curso) REFERENCES curso(id_curso) ON DELETE CASCADE,
    CONSTRAINT chk_horario_dia CHECK (dia_semana IN ('LUNES','MARTES','MIERCOLES','JUEVES','VIERNES','SABADO','DOMINGO')),
    CONSTRAINT chk_horario_rango CHECK (hora_inicio < hora_fin)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS solicitud (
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
    CONSTRAINT fk_solicitud_usuario FOREIGN KEY (id_solicitante) REFERENCES usuario(id_usuario),
    CONSTRAINT fk_solicitud_curso FOREIGN KEY (id_curso) REFERENCES curso(id_curso) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_curso_destino FOREIGN KEY (id_curso_destino) REFERENCES curso(id_curso) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_matricula FOREIGN KEY (id_matricula) REFERENCES matricula(id_matricula) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_seccion FOREIGN KEY (id_seccion) REFERENCES seccion(id_seccion) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_horario FOREIGN KEY (id_horario) REFERENCES horario_curso(id_horario) ON DELETE SET NULL,
    CONSTRAINT fk_solicitud_revisor FOREIGN KEY (id_revisor) REFERENCES usuario(id_usuario),
    CONSTRAINT chk_solicitud_tipo CHECK (tipo IN ('CAMBIO_HORARIO','RECTIFICACION_CURSO','MATRICULA')),
    CONSTRAINT chk_solicitud_estado CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA'))
) ENGINE=InnoDB;

INSERT INTO horario_curso (id_curso, dia_semana, hora_inicio, hora_fin, aula, estado)
SELECT c.id_curso, 'LUNES', '18:00', '20:00', 'A101', 1 FROM curso c
WHERE c.nombre = 'Desarrollo de Interfaces 3'
  AND NOT EXISTS (SELECT 1 FROM horario_curso h WHERE h.id_curso = c.id_curso);

INSERT INTO horario_curso (id_curso, dia_semana, hora_inicio, hora_fin, aula, estado)
SELECT c.id_curso, 'MARTES', '18:00', '20:00', 'A102', 1 FROM curso c
WHERE c.nombre = 'Arquitectura de Servicios Web'
  AND NOT EXISTS (SELECT 1 FROM horario_curso h WHERE h.id_curso = c.id_curso);

INSERT INTO horario_curso (id_curso, dia_semana, hora_inicio, hora_fin, aula, estado)
SELECT c.id_curso, 'MIERCOLES', '18:00', '20:00', 'B201', 1 FROM curso c
WHERE c.nombre = 'Base de Datos Avanzadas'
  AND NOT EXISTS (SELECT 1 FROM horario_curso h WHERE h.id_curso = c.id_curso);

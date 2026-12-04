-- Consultas de solo lectura para verificar bd_final en MySQL Workbench.
USE bd_final;

SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = 'bd_final'
ORDER BY TABLE_NAME;

SELECT 'rol' AS tabla, COUNT(*) AS registros FROM rol
UNION ALL SELECT 'usuario', COUNT(*) FROM usuario
UNION ALL SELECT 'docente', COUNT(*) FROM docente
UNION ALL SELECT 'alumno', COUNT(*) FROM alumno
UNION ALL SELECT 'seccion', COUNT(*) FROM seccion
UNION ALL SELECT 'curso', COUNT(*) FROM curso
UNION ALL SELECT 'asignacion_curso', COUNT(*) FROM asignacion_curso
UNION ALL SELECT 'matricula', COUNT(*) FROM matricula
UNION ALL SELECT 'nota_curso', COUNT(*) FROM nota_curso
UNION ALL SELECT 'horario_curso', COUNT(*) FROM horario_curso
UNION ALL SELECT 'solicitud', COUNT(*) FROM solicitud;

SELECT TRIGGER_NAME, EVENT_MANIPULATION, EVENT_OBJECT_TABLE
FROM INFORMATION_SCHEMA.TRIGGERS
WHERE TRIGGER_SCHEMA = 'bd_final'
ORDER BY TRIGGER_NAME;

SELECT id_nota, id_curso, id_alumno, nombre_evaluacion, calificacion, ponderacion
FROM nota_curso
ORDER BY id_curso, id_alumno, id_nota;

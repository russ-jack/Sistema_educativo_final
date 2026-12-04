# Módulo de horarios, matrículas y solicitudes

## Reglas implementadas

### Matrículas

- La primera matrícula activa es válida.
- Se rechazan duplicados por alumno y sección, secciones inactivas y exceso de capacidad.
- Al registrar la quinta matrícula activa en el mismo periodo, la API devuelve una advertencia.
- La sexta matrícula activa del mismo periodo se rechaza con HTTP 400.
- El alumno no puede matricularse si los horarios de la nueva sección se cruzan con sus otros cursos.

### Horarios

- Cada curso puede tener día, hora inicial, hora final, aula y estado.
- La hora inicial debe ser anterior a la final.
- Se validan choques por sección, docente asignado, aula y otros cursos del alumno.
- El administrador crea, edita y elimina horarios directamente.
- El docente solicita cambios; solo el administrador los aprueba o rechaza.

### Rectificaciones

- El alumno solicita una rectificación indicando matrícula, curso destino y motivo.
- No puede solicitar cambios sobre matrículas de otros alumnos.
- El docente asignado a la sección original revisa la solicitud.
- El administrador puede supervisar y revisar todas las solicitudes.
- Una aprobación actualiza la sección de la matrícula de forma transaccional.
- Se conserva el historial con estado, revisor, comentario y fecha.
- Se bloquea si hay notas en la sección original, duplicados, falta de capacidad, más de 5 matrículas o choques de horario.

## Endpoints principales

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/horarios` | Horarios visibles según rol |
| POST | `/api/horarios` | Crear horario (ADMIN) |
| PUT/DELETE | `/api/horarios/{id}` | Editar/eliminar horario (ADMIN) |
| GET | `/api/solicitudes` | Solicitudes propias o revisables según rol |
| POST | `/api/solicitudes` | Nueva solicitud de horario o rectificación |
| PUT | `/api/solicitudes/{id}/revision` | Aprobar o rechazar |
| GET | `/api/courses/catalogo` | Cursos activos para seleccionar destino |

## Base de datos

Las 9 tablas originales se mantienen y se añaden:

1. `horario_curso`
2. `solicitud`

Para una base existente, ejecuta `database/bd_final_upgrade_horarios_solicitudes.sql`. Es no destructiva y no elimina datos.

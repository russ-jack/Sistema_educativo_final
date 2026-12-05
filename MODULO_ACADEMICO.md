# Módulo de horarios, matrículas y solicitudes

## Reglas implementadas

### Matrículas

- La primera matrícula activa es válida.
- Se rechazan duplicados por alumno y sección, secciones inactivas y exceso de capacidad.
- Al registrar la quinta matrícula activa en el mismo periodo, la API devuelve una advertencia.
- La sexta matrícula activa del mismo periodo se rechaza con HTTP 400.
- El alumno no puede matricularse si los horarios de la nueva sección se cruzan con sus otros cursos.

### Solicitudes de matrícula con aprobación docente

- El alumno entra a **Oferta Académica** y ve periodo, secciones, cursos, docentes, horarios, cupos y su estado (disponible, matriculado o solicitud pendiente).
- Al solicitar matrícula se crea una `solicitud` de tipo `MATRICULA` con `id_seccion` y estado `PENDIENTE`.
- Se valida lo mismo que en una matrícula directa: duplicados, sección activa, capacidad, máximo de 5 por periodo y choque de horarios.
- No se permite una segunda solicitud pendiente para la misma sección.
- El docente asignado a la sección la revisa desde **Mi Clase**; el administrador también puede revisarla.
- Al aprobarla se crea la matrícula dentro de la misma transacción, con bloqueo de sección y alumno para evitar duplicados concurrentes.
- El comentario de revisión es obligatorio y el alumno lo ve en su historial.
- El docente solo lista notas y matrículas de las secciones que tiene asignadas.

### Registro público de alumnos

- `POST /api/auth/registro` crea siempre un usuario con rol `ALUMNO` y su perfil de alumno; ignora cualquier rol enviado por el cliente.
- Valida DNI de 8 dígitos, nombre y apellido, correo válido y contraseña de 6 a 72 caracteres.
- Devuelve HTTP 409 si el DNI o el correo ya existen, y un JWT para entrar directamente a la oferta académica.
- Las cuentas de docente y administrador solo las crea el administrador.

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
| POST | `/api/solicitudes` | Nueva solicitud de matrícula, horario o rectificación |
| PUT | `/api/solicitudes/{id}/revision` | Aprobar o rechazar |
| GET | `/api/courses/catalogo` | Cursos activos para seleccionar destino |
| GET | `/api/oferta-academica` | Secciones, cursos, docentes, horarios, cupos y estado del alumno |
| GET | `/api/mi-clase` | Clases del docente con alumnos y solicitudes pendientes |
| POST | `/api/auth/registro` | Registro público de alumnos |

## Base de datos

Las 9 tablas originales se mantienen y se añaden:

1. `horario_curso`
2. `solicitud`

Para una base existente, ejecuta `database/bd_final_upgrade_horarios_solicitudes.sql` y después `database/bd_final_upgrade_matricula.sql`. Ambas son no destructivas e idempotentes: la primera crea las tablas nuevas y la segunda añade `solicitud.id_seccion` con su llave foránea y amplía el `CHECK` de tipo para aceptar `MATRICULA`.

# Sistema de Gestión Académica Centralizada (IDAT)

Aplicación web SPA desarrollada con **Angular 22**, **Spring Boot 4** y **MySQL 8** (`bd_final` con **11 tablas** relacionales) para la gestión centralizada de usuarios, roles, docentes, alumnos, secciones, cursos, asignaciones, matrículas, horarios, calificaciones y solicitudes académicas, con autenticación **JWT**.

**Autor:** Russ Jack Tapia Apaza  
**Unidad Didáctica:** Desarrollo de Interfaces 3 — IDAT (Evaluación Final)  
**Repositorio:** https://github.com/russ-jack/Sistema_educativo_final.git

---

## Modelo de Base de Datos (11 Tablas)

### Modelo original (9)

1. `rol` (`ADMIN`, `DOCENTE`, `ALUMNO`)
2. `usuario` (`dni`, `nombre`, `apellido`, `email`, `password_hash`, `estado`, `id_rol`)
3. `docente` (`id_usuario`, `especialidad`, `grado_academico`, `telefono`)
4. `alumno` (`id_usuario`, `dni_apoderado`, `telefono`, `fecha_nacimiento`)
5. `seccion` (`nombre_seccion`, `periodo_academico`, `capacidad_maxima`, `estado`)
6. `curso` (`id_seccion`, `nombre`, `descripcion`, `estado`)
7. `asignacion_curso` (`id_docente`, `id_curso`, `estado`)
8. `matricula` (`id_alumno`, `id_seccion`, `fecha_matricula`, `estado`)
9. `nota_curso` (`id_curso`, `id_alumno`, `nombre_evaluacion`, `calificacion`, `ponderacion`)

### Ampliación (2)

10. `horario_curso` (`id_curso`, `dia_semana`, `hora_inicio`, `hora_fin`, `aula`, `estado`)
11. `solicitud` (`tipo`, `estado`, `id_solicitante`, `id_seccion`, `id_matricula`, `id_curso_destino`, `id_horario`, `motivo`, `comentario_revision`, `id_revisor`, `fecha_creacion`, `fecha_revision`)

Los tipos de solicitud son `MATRICULA`, `CAMBIO_HORARIO` y `RECTIFICACION_CURSO`.

El diagrama ER está en [`database/diagrama_er_bd_final.png`](database/diagrama_er_bd_final.png).

---

## Reglas de Negocio

- **Notas:** máximo 3 evaluaciones por alumno y curso, calificación de 0 a 20 y promedio ponderado. Los triggers de MySQL también bloquean la cuarta nota.
- **Matrículas:** mínimo 1 y máximo 5 activas por periodo. La quinta devuelve una advertencia y la sexta se rechaza. Se valida capacidad, duplicados y choque de horarios.
- **Oferta académica:** el ALUMNO consulta secciones, cursos, docentes, horarios y cupos, y envía su solicitud de matrícula (`solicitud` tipo `MATRICULA`).
- **Aprobación docente:** el DOCENTE revisa la solicitud en **Mi Clase**; al aprobarla se crea la matrícula de forma transaccional y el alumno aparece en su lista de clase. El ADMIN puede supervisar todas las solicitudes.
- **Registro público:** cualquier persona puede crear una cuenta de **ALUMNO** desde `/registro`. Las cuentas de DOCENTE y ADMIN solo las crea el administrador.
- **Horarios:** el ADMIN los administra; el DOCENTE solicita cambios y el ADMIN los aprueba. Se validan choques por sección, docente, aula y alumno.
- **Rectificaciones:** el ALUMNO las solicita, el DOCENTE asignado las revisa y el ADMIN las supervisa. Se conserva el historial completo.

Detalle ampliado en [`MODULO_ACADEMICO.md`](MODULO_ACADEMICO.md).

---

## Instalación y Ejecución

### 1. Base de Datos (MySQL 8)

Ejecuta [`database/bd_final.sql`](database/bd_final.sql) en MySQL Workbench o por consola:

```bash
mysql -u root -p < database/bd_final.sql
```

Si la base ya existe con las 9 tablas originales, aplica solo la migración no destructiva:

```bash
mysql -u root -p bd_final < database/bd_final_upgrade_horarios_solicitudes.sql
mysql -u root -p bd_final < database/bd_final_upgrade_matricula.sql
```

La segunda migración añade `solicitud.id_seccion` y habilita el tipo `MATRICULA`. Ambas son idempotentes.

### 2. Backend (Spring Boot API — Puerto `9090`)

Los secretos se leen de variables de entorno y **no se guardan en el repositorio**:

```powershell
cd backend
$env:DB_PASSWORD = 'tu_contraseña_local'
$env:JWT_SECRET = 'una_clave_de_al_menos_64_caracteres'
.\mvnw.cmd spring-boot:run
```

También puedes usar `.\iniciar-backend.ps1`, que solicita la contraseña de forma segura y genera el secreto JWT automáticamente.

### 3. Frontend (Angular SPA — Puerto `4200`)

```bash
cd frontend
npm install
npm start
```

Abrir `http://localhost:4200`.

---

## Pruebas

```powershell
# Backend (27 pruebas)
cd backend; .\mvnw.cmd test

# Frontend unitarias (48 pruebas)
cd frontend; npm test -- --watch=false

# E2E con navegador visible (14 escenarios, 23 capturas)
cd frontend; npx playwright test --headed
```

Las evidencias se guardan en [`evidencias/playwright/`](evidencias/playwright/).

---

## Credenciales de Prueba por Rol

| Rol | DNI (Usuario) | Contraseña | Permisos |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `00000000` | `admin123` | C/R/A/E en Usuarios, Roles, Cursos, Secciones, Asignaciones, Matrículas, Horarios, Notas, Solicitudes y Reportes |
| **DOCENTE** | `11111111` | `profe123` | Consultar Cursos y Alumnos; C/R/A/E en Notas (máx. 3 + promedio) de sus cursos asignados; **Mi Clase** con su lista de alumnos y aprobación de matrículas; revisar solicitudes de sus secciones; Reportes |
| **ALUMNO** | `22222222` | `est123` | Consultar Cursos matriculados, Calificaciones y Horarios; **Oferta Académica** con solicitud de matrícula; solicitar rectificaciones |
| **ALUMNO** | `74859612` | `est123` | Igual que el perfil ALUMNO |

También puedes crear tu propia cuenta de alumno desde **"Crear cuenta de alumno"** en la pantalla de login (`/registro`).

---

## Documentación

- [`INFORME_FINAL.md`](INFORME_FINAL.md) — informe técnico completo.
- [`INFORME_FINAL.pdf`](INFORME_FINAL.pdf) — versión PDF para entrega.
- [`PASO_A_PASO_MYSQL.md`](PASO_A_PASO_MYSQL.md) — configuración de MySQL Workbench.
- [`database/CONFIGURAR_WORKBENCH.md`](database/CONFIGURAR_WORKBENCH.md) — conexión y verificación.
- [`database/consultas_verificacion.sql`](database/consultas_verificacion.sql) — consultas de comprobación.

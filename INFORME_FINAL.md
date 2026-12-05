# Informe Técnico — Evaluación Final

## Desarrollo de Interfaces 3

**Institución:** IDAT — Escuela de Tecnología  
**Unidad Didáctica:** Desarrollo de Interfaces 3  
**Estudiante:** Russ Jack Tapia Apaza  
**Proyecto:** Sistema de Gestión Académica Centralizada  
**Stack:** Angular 22 · Spring Boot 4 · MySQL 8 · JWT  
**Repositorio:** https://github.com/russ-jack/Sistema_educativo_final.git  
**Fecha:** Diciembre 2026

---

## 1. Contexto y solución propuesta

La institución educativa necesitaba reemplazar el registro manual de usuarios, docentes, alumnos, secciones, cursos, matrículas, horarios y calificaciones por una plataforma web centralizada. El sistema debía garantizar tres cosas:

1. **Seguridad por roles:** cada usuario solo accede a las funciones propias de su perfil (`ADMIN`, `DOCENTE`, `ALUMNO`).
2. **Reglas académicas verificables:** máximo tres evaluaciones por curso, promedio ponderado, capacidad de sección y límite de matrículas por periodo.
3. **Trazabilidad:** toda solicitud académica conserva su estado, revisor, comentario y fecha, sin borrar el historial.

La solución es una **SPA Angular** que consume una **API REST Spring Boot** protegida con **JWT HS256**, persistida en **MySQL 8** con un modelo relacional de **11 tablas**. Se añadieron dos tablas a las nueve originales del modelo del curso: `horario_curso` y `solicitud`. La ampliación es no destructiva y está documentada en una migración independiente.

---

## 2. Arquitectura general

```
┌──────────────────────────────┐
│  Angular 22 (SPA)            │
│  localhost:4200              │
│  Guards · Interceptores      │
│  Lazy Loading · Pipes        │
└──────────────┬───────────────┘
               │ HTTP + Bearer JWT
               ▼
┌──────────────────────────────┐
│  Spring Boot 4 (API REST)    │
│  localhost:9090              │
│  Spring Security · JWT       │
│  JPA / Hibernate             │
└──────────────┬───────────────┘
               │ JDBC
               ▼
┌──────────────────────────────┐
│  MySQL 8 — bd_final          │
│  localhost:3307              │
│  11 tablas · 2 triggers      │
│  InnoDB · utf8mb4            │
└──────────────────────────────┘
```

**Capas del backend:** `controller` → `repository` → `entity`, con `service` para reglas de negocio y `security` para autenticación y autorización.  
**Capas del frontend:** `core` (guards, interceptores, servicios) → `components` (páginas y layouts) → `models` (contratos tipados).

---

## 3. Base de datos relacional MySQL (`bd_final`)

El script principal es [`database/bd_final.sql`](database/bd_final.sql), con motor **InnoDB** y codificación **utf8mb4**. El modelo completo tiene **11 tablas**.

### 3.1 Tablas del modelo original (9)

| # | Tabla | Propósito | Campos principales |
| :-: | :--- | :--- | :--- |
| 1 | `rol` | Catálogo de roles | `id_rol`, `nombre_rol`, `descripcion` |
| 2 | `usuario` | Credenciales y cuenta | `dni`, `nombre`, `apellido`, `email`, `password_hash`, `estado`, `id_rol` |
| 3 | `docente` | Perfil académico 1:1 | `id_usuario`, `especialidad`, `grado_academico`, `telefono` |
| 4 | `alumno` | Perfil estudiantil 1:1 | `id_usuario`, `dni_apoderado`, `telefono`, `fecha_nacimiento` |
| 5 | `seccion` | Sección por periodo | `nombre_seccion`, `periodo_academico`, `capacidad_maxima`, `estado` |
| 6 | `curso` | Curso dentro de sección | `id_seccion`, `nombre`, `descripcion`, `estado` |
| 7 | `asignacion_curso` | Relación N:M docente-curso | `id_docente`, `id_curso`, `estado` |
| 8 | `matricula` | Relación N:M alumno-sección | `id_alumno`, `id_seccion`, `fecha_matricula`, `estado` |
| 9 | `nota_curso` | Evaluaciones por curso/alumno | `id_curso`, `id_alumno`, `nombre_evaluacion`, `calificacion`, `ponderacion` |

### 3.2 Tablas añadidas (2)

| # | Tabla | Propósito | Campos principales |
| :-: | :--- | :--- | :--- |
| 10 | `horario_curso` | Horario semanal por curso | `id_curso`, `dia_semana`, `hora_inicio`, `hora_fin`, `aula`, `estado` |
| 11 | `solicitud` | Historial de solicitudes académicas | `tipo`, `estado`, `id_solicitante`, `id_seccion`, `id_matricula`, `id_curso_destino`, `id_horario`, `motivo`, `comentario_revision`, `id_revisor`, `fecha_creacion`, `fecha_revision` |

El campo `tipo` admite `MATRICULA`, `CAMBIO_HORARIO` y `RECTIFICACION_CURSO`, restringido por el `CHECK chk_solicitud_tipo`. Para las solicitudes de matrícula se añadió la columna `id_seccion` con su llave foránea `fk_solicitud_seccion`.

### 3.3 Diagrama entidad-relación

![Diagrama ER de las 11 tablas](database/diagrama_er_bd_final.png)

### 3.4 Restricciones y triggers

- **Claves foráneas** con integridad referencial entre usuarios, perfiles, secciones, cursos, matrículas, notas, horarios y solicitudes.
- **Índices únicos** para evitar duplicados de matrícula (`id_alumno`, `id_seccion`), de nota por evaluación y de asignación docente-curso.
- **`trg_nota_curso_limite_insert`** y **`trg_nota_curso_limite_update`**: bloquean una cuarta evaluación para el mismo alumno y curso en la propia base de datos.
- **Borrado lógico:** horarios y matrículas se desactivan (`estado = 0`) cuando existen referencias históricas, evitando perder trazabilidad.

### 3.5 Migración para bases existentes

[`database/bd_final_upgrade_horarios_solicitudes.sql`](database/bd_final_upgrade_horarios_solicitudes.sql) añade las dos tablas nuevas sin eliminar datos. Se ejecutó **dos veces consecutivas** en MySQL Workbench para comprobar que es idempotente: la segunda ejecución no produjo errores ni duplicados.

[`database/bd_final_upgrade_matricula.sql`](database/bd_final_upgrade_matricula.sql) incorpora la solicitud de matrícula con aprobación docente: crea `solicitud.id_seccion` si no existe, añade `fk_solicitud_seccion` y reemplaza el `CHECK chk_solicitud_tipo` para aceptar `MATRICULA`. También se ejecutó **dos veces** con el mismo resultado correcto.

### 3.6 Validación en MySQL Workbench

| Verificación | Resultado |
| :--- | :--- |
| Tablas creadas en `bd_final` | **11** |
| Triggers activos | **2** |
| Roles sembrados | **3** (`ADMIN`, `DOCENTE`, `ALUMNO`) |
| Secciones sembradas | **2** (`A`, `B` — periodo 2026-II) |
| Backend conectado a MySQL | Correcto |
| Login JWT contra MySQL | Correcto |
| Columna `solicitud.id_seccion` y llave foránea | Presentes |
| `CHECK chk_solicitud_tipo` con `MATRICULA` | Activo |
| Asignaciones docente-curso sembradas | **3** (dos secciones con docente) |

---

## 4. Backend — API REST Spring Boot

### 4.1 Seguridad

- **Autenticación:** `POST /api/auth/login` valida DNI y contraseña con `BCrypt`, emite un JWT HS256 con rol y expiración.
- **Registro público:** `POST /api/auth/registro` crea únicamente cuentas de **ALUMNO** con su perfil estudiantil, en una transacción. Ignora cualquier rol enviado por el cliente, valida formato de DNI y correo, exige contraseña de 6 a 72 caracteres y responde **409** si el DNI o el correo ya existen. Las cuentas de DOCENTE y ADMIN solo las crea el administrador.
- **Autorización:** `JwtFilter` valida la firma, la expiración y **revalida que el usuario siga activo** en cada petición.
- **Reglas por rol:** `AcademicSecurityService` centraliza las comprobaciones de ADMIN, DOCENTE y ALUMNO; los controladores no confían en datos del cliente.
- **Secretos fuera del repositorio:** la contraseña de MySQL (`DB_PASSWORD`) y la clave JWT (`JWT_SECRET`) se leen de variables de entorno. El script `iniciar-backend.ps1` solicita la contraseña de forma segura y genera el secreto si no existe.

### 4.2 Endpoints principales

| Método | Ruta | Rol | Uso |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/login` | Público | Autenticación y emisión de JWT |
| POST | `/api/auth/registro` | Público | Registro de alumnos con JWT |
| GET | `/api/oferta-academica` | Autenticado | Secciones, cursos, docentes, horarios, cupos y estado del alumno |
| GET | `/api/mi-clase` | DOCENTE | Clases asignadas, alumnos y solicitudes pendientes |
| GET/POST/PUT/DELETE | `/api/users/**` | ADMIN | CRUD de usuarios y roles |
| GET | `/api/roles` | ADMIN | Catálogo de roles |
| GET/POST/PUT/DELETE | `/api/courses/**` | Según rol | Cursos, catálogo y detalle |
| GET/POST/PUT/DELETE | `/api/secciones/**` | ADMIN / consulta | Secciones y capacidad |
| GET/POST/DELETE | `/api/asignaciones/**` | ADMIN | Asignación docente-curso |
| GET/POST/PUT/DELETE | `/api/matriculas/**` | ADMIN / consulta | Matrículas y corrección de sección |
| GET/POST/PUT/DELETE | `/api/notas/**` | DOCENTE / ADMIN | Notas (máx. 3) y promedio |
| GET | `/api/notas/promedio` | DOCENTE / ALUMNO | Promedio ponderado |
| GET/POST/PUT/DELETE | `/api/horarios/**` | ADMIN / consulta | Horarios por curso |
| GET/POST | `/api/solicitudes` | Según rol | Solicitudes propias o revisables |
| PUT | `/api/solicitudes/{id}/revision` | DOCENTE / ADMIN | Aprobar o rechazar |
| GET | `/api/reports/summary` | ADMIN / DOCENTE | Resumen institucional |

### 4.3 Reglas de negocio implementadas

**Notas**
- Máximo **3 evaluaciones** por alumno y curso (validado en API y en triggers).
- Calificación entre **0 y 20**.
- Ponderaciones válidas y promedio ponderado exacto.

**Matrículas**
- Sin duplicados por alumno y sección.
- Sección activa y con capacidad disponible.
- **Mínimo 1 y máximo 5 matrículas activas** por periodo.
- Al registrar la **quinta**, la API devuelve una **advertencia** visible.
- La **sexta** se rechaza con HTTP 400 y mensaje explicativo.
- Validación de choque de horarios antes de matricular.

**Solicitudes de matrícula con aprobación docente**
- El ALUMNO consulta la oferta académica y solicita matrícula en una sección; se crea una `solicitud` tipo `MATRICULA` en estado `PENDIENTE`.
- Se aplican las mismas validaciones de una matrícula directa y se impide una segunda solicitud pendiente para la misma sección.
- El DOCENTE asignado a la sección la revisa desde **Mi Clase**; el ADMIN también puede revisarla.
- Al aprobarla se crea la matrícula **en la misma transacción**, con bloqueo pesimista de sección y alumno para evitar duplicados concurrentes.
- El comentario de revisión es obligatorio (no se aceptan espacios en blanco) y queda visible para el alumno.

**Alcance del docente**
- `GET /api/notas` y `GET /api/matriculas` devuelven únicamente los registros de los cursos y secciones que tiene asignados, de modo que solo pueda editar notas de sus propias clases.

**Horarios**
- Hora inicial anterior a la final.
- Choques por sección, docente asignado, aula y otros cursos del alumno.
- El ADMIN crea, edita y desactiva horarios.
- El DOCENTE solicita cambios; solo el ADMIN los aprueba o rechaza.
- La aprobación **reactiva** un horario inactivo equivalente en lugar de duplicarlo.

**Rectificaciones de curso**
- El ALUMNO solicita la rectificación indicando matrícula, curso destino y motivo.
- Solo puede operar sobre sus propias matrículas.
- El DOCENTE asignado a la sección original revisa la solicitud.
- El ADMIN supervisa y puede revisar todas las solicitudes.
- La aprobación actualiza la matrícula de forma **transaccional**.
- Se bloquea si hay notas en la sección original, duplicados, falta de capacidad, exceso de matrículas o choque de horarios.
- El historial conserva estado, revisor, comentario y fechas.

---

## 5. Frontend — SPA Angular 22

### 5.1 Rutas y Lazy Loading

`app.routes.ts` carga el login y el dashboard mediante `loadComponent` y `loadChildren`. Las rutas internas viven en `dashboard.routes.ts`:

| Ruta | Componente | Protección |
| :--- | :--- | :--- |
| `/login` | `Login` | `loginGuard` |
| `/registro` | `Register` | `loginGuard` (registro público de alumnos) |
| `/dashboard` | `DashboardLayout` | `authGuard` |
| `/dashboard/cursos` | `CourseManagement` | Autenticado |
| `/dashboard/cursos/:id` | `CourseDetail` | Autenticado (ruta parametrizada) |
| `/dashboard/oferta` | `AcademicOffer` | `roleGuard` solo ALUMNO |
| `/dashboard/mi-clase` | `MyClasses` | `roleGuard` solo DOCENTE |
| `/dashboard/inscripciones` | `EnrollmentManagement` | Autenticado |
| `/dashboard/solicitudes` | `AcademicRequests` | Autenticado |
| `/dashboard/usuarios` | `UserManagement` | `roleGuard` solo ADMIN |
| `/dashboard/reportes` | `Reports` | `roleGuard` ADMIN/DOCENTE |
| `/acceso-denegado` | `AccessDenied` | Pública (403) |
| `/**` | `NotFound` | Pública (404) |

### 5.2 Guards, interceptores, pipes y directivas

- **`authGuard`:** valida token y expiración `exp`.
- **`roleGuard`:** compara `route.data['roles']` con el rol del token.
- **`loginGuard`:** impide volver al login con sesión activa.
- **`authInterceptor`:** inyecta `Authorization: Bearer <token>`.
- **`errorInterceptor`:** centraliza `401`, `403` y errores de red.
- **`RoleLabelPipe`:** traduce códigos de rol a etiquetas legibles.
- **`CourseFilterPipe`:** filtrado reactivo de cursos.
- **`HasRoleDirective`:** muestra u oculta elementos según el rol.

### 5.3 Aislamiento por rol

- El ALUMNO solo ve sus propias matrículas, notas y solicitudes.
- El DOCENTE solo revisa solicitudes de las secciones que tiene asignadas y solo lista notas y matrículas de esas secciones.
- El ADMIN administra usuarios, secciones, horarios y supervisa solicitudes.
- El menú lateral se construye según el rol y las rutas protegidas redirigen a `/acceso-denegado`.

### 5.4 Diseño y motion

Se aplicó una capa de movimiento y acabado visual coherente con un producto fintech:

- Variables de color, sombras y radios consistentes en `styles.css`.
- Transiciones de entrada en login, dashboard y tarjetas.
- Animaciones de feedback en tablas, alertas y botones.
- `View Transitions` para navegación entre rutas.
- Respeto de `prefers-reduced-motion` para accesibilidad.
- Al pulsar **Editar**, el formulario se desplaza a la vista y se resalta con un pulso (`scrollIntoView` + `editing-highlight`) en notas, usuarios y cursos.
- Indicador de estado offline y cola de sincronización.

---

## 6. Pruebas y resultados

### 6.1 Pruebas de integración del backend

Ejecutadas con `.\mvnw.cmd test` sobre H2 en memoria:

| Suite | Pruebas | Resultado |
| :--- | :-: | :---: |
| `AcademicoIntegrationTests` | 14 | Aprobadas |
| `SolicitudesIntegrationTests` | 7 | Aprobadas |
| `AuthRegistroIntegrationTests` | 4 | Aprobadas |
| `DataInitializerIntegrationTests` | 1 | Aprobada |
| `T10AngularFinalApiV2ApplicationTests` | 1 | Aprobada |
| **Total** | **27** | **27/27** |

Cobertura funcional: login, registro público, roles, usuarios, cursos, secciones, asignaciones, matrículas, límite de notas, promedio, horarios, solicitudes de matrícula con aprobación docente, alcance de notas del docente y rectificaciones.

### 6.2 Pruebas unitarias del frontend

Ejecutadas con **Vitest** en 10 archivos de prueba:

| Métrica | Resultado |
| :--- | :---: |
| Pruebas ejecutadas | **48** |
| Pruebas aprobadas | **48** |
| Pruebas fallidas | **0** |
| Build de producción | Correcto, sin advertencias (3 rutas prerenderizadas) |

Incluyen los componentes nuevos `Register`, `AcademicOffer` y `MyClasses`: renderizado por rol, validaciones de formulario, envío de solicitudes y revisión docente.

### 6.3 Pruebas E2E con Playwright (navegador visible)

Ejecutadas contra **MySQL real**, backend en `9090` y frontend en `4200`, con `--headed`:

| ID | Escenario | Rol | Resultado |
| :-: | :--- | :--- | :---: |
| PF-01 | Rechazo de credenciales incorrectas sin cerrar el login | Público | Aprobado |
| PF-02 | ALUMNO no puede leer notas ajenas ni entrar a usuarios | ALUMNO | Aprobado |
| PF-03 | DOCENTE registra y edita la tercera nota y rechaza la cuarta | DOCENTE | Aprobado |
| PF-04 | Cálculo y consulta del promedio ponderado | DOCENTE / ALUMNO | Aprobado |
| PF-05 | Ruta inexistente muestra la vista 404 | Público | Aprobado |
| PF-06 | ADMIN crea, edita y elimina un alumno; el perfil inicia sesión | ADMIN | Aprobado |
| PF-07 | ADMIN gestiona un curso y abre su detalle parametrizado | ADMIN | Aprobado |
| PF-08 | ADMIN registra asignación y matrícula y limpia los datos | ADMIN | Aprobado |
| PF-09 | La quinta matrícula advierte y la sexta se bloquea | ADMIN | Aprobado |
| PF-10 | ADMIN recibe error visual al crear un horario cruzado | ADMIN | Aprobado |
| PF-11 | DOCENTE solicita cambio de horario y ADMIN lo aprueba | DOCENTE / ADMIN | Aprobado |
| PF-12 | ALUMNO solicita rectificación y DOCENTE la aprueba | ALUMNO / DOCENTE | Aprobado |
| PF-13 | Registro público crea una cuenta de ALUMNO y entra a la oferta académica | Público / ALUMNO | Aprobado |
| PF-14 | ALUMNO solicita matrícula desde la oferta y DOCENTE la acepta en Mi Clase | ALUMNO / DOCENTE | Aprobado |
| PF-15 | DOCENTE pulsa Editar y el formulario de la nota queda visible y resaltado | DOCENTE | Aprobado |

**Total: 14/14 escenarios aprobados.** Las pruebas crean y eliminan sus propios datos temporales (cursos, usuarios, asignaciones y matrículas), por lo que no alteran los datos semilla y pueden repetirse.

### 6.4 Evidencias visuales

Las capturas se encuentran en `evidencias/playwright/`:

| Archivo | Evidencia |
| :--- | :--- |
| `01-login.png` | Pantalla de login con diseño final |
| `02-ruta-404.png` | Vista 404 |
| `03-admin-usuarios-crud.png` | CRUD de usuarios |
| `04-curso-detalle-parametrizado.png` | Ruta `cursos/:id` |
| `05-admin-asignacion-curso.png` | Asignación docente-curso |
| `06-admin-matricula.png` | Registro de matrícula |
| `07-docente-tercera-nota.png` | Tercera nota registrada |
| `08-cuarta-nota-rechazada.png` | Bloqueo de la cuarta nota |
| `09-alumno-promedio.png` | Promedio del alumno |
| `10-alumno-acceso-denegado.png` | Acceso denegado 403 |
| `11-quinta-matricula-advertencia.png` | Advertencia de quinta matrícula |
| `12-sexta-matricula-bloqueada.png` | Bloqueo de la sexta matrícula |
| `13-conflicto-horario.png` | Conflicto de horario |
| `14-solicitud-cambio-horario.png` | Solicitud de cambio de horario |
| `15-aprobacion-cambio-horario.png` | Aprobación del cambio |
| `16-solicitud-rectificacion.png` | Rectificación del alumno |
| `17-aprobacion-rectificacion.png` | Aprobación docente |
| `18-registro-publico-alumno.png` | Registro público de alumno |
| `19-oferta-academica.png` | Oferta académica con cupos, docentes y horarios |
| `20-solicitud-matricula-enviada.png` | Solicitud de matrícula enviada |
| `21-mi-clase-solicitud-pendiente.png` | Solicitud pendiente en Mi Clase |
| `22-mi-clase-alumno-aprobado.png` | Alumno aprobado en la lista de la clase |
| `23-docente-editar-nota.png` | Botón Editar con desplazamiento y resaltado del formulario |

---

## 7. Cumplimiento de la rúbrica

| Criterio | Evidencia en el proyecto | Estado |
| :--- | :--- | :---: |
| **Base de datos relacional** | 11 tablas InnoDB, claves foráneas, índices, triggers, script y dos migraciones idempotentes | Cumplido |
| **API REST y seguridad** | Spring Boot 4, JWT HS256, BCrypt, roles, validación de usuario activo, registro público limitado a ALUMNO y secretos por entorno | Cumplido |
| **SPA Angular** | Angular 22, lazy loading, guards, interceptores, pipes, directivas, rutas parametrizadas y 404 | Cumplido |
| **Reglas de negocio** | Límite de 3 notas, promedio ponderado, capacidad, 1–5 matrículas, horarios, rectificaciones y matrícula con aprobación docente | Cumplido |
| **Visibilidad por rol** | Oferta académica para el alumno y Mi Clase con alumnos y aprobaciones para el docente | Cumplido |
| **Pruebas y evidencias** | 27 pruebas backend, 48 unitarias frontend, 14 E2E con navegador visible y 23 capturas | Cumplido |

---

## 8. Instalación y ejecución

### 8.1 Base de datos

```sql
SOURCE database/bd_final.sql;
```

Para una base existente:

```sql
SOURCE database/bd_final_upgrade_horarios_solicitudes.sql;
SOURCE database/bd_final_upgrade_matricula.sql;
```

### 8.2 Backend

```powershell
cd backend
$env:DB_PASSWORD = 'tu_contraseña_local'
$env:JWT_SECRET = 'una_clave_de_al_menos_64_caracteres'
.\mvnw.cmd spring-boot:run
```

También puede usarse `.\iniciar-backend.ps1`, que solicita la contraseña de forma segura y genera el secreto JWT.

### 8.3 Frontend

```bash
cd frontend
npm install
npm start
```

Abrir `http://localhost:4200`.

### 8.4 Credenciales demo

| Rol | DNI | Contraseña |
| :--- | :--- | :--- |
| ADMIN | `00000000` | `admin123` |
| DOCENTE | `11111111` | `profe123` |
| ALUMNO | `22222222` | `est123` |
| ALUMNO | `74859612` | `est123` |

### 8.5 Pruebas

```powershell
# Backend
cd backend; .\mvnw.cmd test

# Frontend unitarias
cd frontend; npm test -- --watch=false

# E2E con navegador visible
cd frontend; npx playwright test --headed
```

---

## 9. Conclusiones

1. El sistema cubre el flujo académico completo: registro de usuarios y de alumnos, cursos, secciones, matrículas, horarios, notas y solicitudes.
2. El alumno sabe **dónde y cuándo matricularse** gracias a la oferta académica, y el docente **acepta la matrícula y ve su lista de clase** desde Mi Clase.
3. Las reglas críticas se validan en **tres capas**: interfaz, API y base de datos, evitando inconsistencias.
4. La seguridad se apoya en JWT, BCrypt y revalidación de usuario activo; el registro público está limitado al rol ALUMNO y los secretos no viven en el repositorio.
5. La experiencia de usuario incorpora motion design, estados de carga, mensajes claros, navegación protegida por rol y formularios de edición que se desplazan y resaltan.
6. La calidad está respaldada por **27 pruebas de backend, 48 unitarias de frontend y 14 escenarios E2E** ejecutados contra MySQL real con navegador visible.
7. La ampliación de 9 a 11 tablas es compatible con bases existentes y conserva el historial académico.

---

## Anexo A — Evidencias visuales

Las 23 capturas completas están en `evidencias/playwright/`. Se muestran las más representativas:

<div class="evidence-grid">

<figure>
<img src="evidencias/playwright/01-login.png" alt="Login">
<figcaption>Login con diseño final y validación de credenciales.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/08-cuarta-nota-rechazada.png" alt="Cuarta nota rechazada">
<figcaption>La API y MySQL bloquean la cuarta evaluación.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/12-sexta-matricula-bloqueada.png" alt="Sexta matrícula bloqueada">
<figcaption>La sexta matrícula del periodo se rechaza con mensaje claro.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/13-conflicto-horario.png" alt="Conflicto de horario">
<figcaption>Detección de cruce de horario antes de guardar.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/15-aprobacion-cambio-horario.png" alt="Aprobación de cambio de horario">
<figcaption>El ADMIN aprueba la solicitud de cambio del DOCENTE.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/17-aprobacion-rectificacion.png" alt="Aprobación de rectificación">
<figcaption>El DOCENTE aprueba la rectificación solicitada por el ALUMNO.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/19-oferta-academica.png" alt="Oferta académica">
<figcaption>El ALUMNO conoce secciones, docentes, horarios y cupos antes de solicitar matrícula.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/22-mi-clase-alumno-aprobado.png" alt="Mi Clase con el alumno aprobado">
<figcaption>El DOCENTE aprueba la solicitud y el alumno aparece en su lista de clase.</figcaption>
</figure>

<figure>
<img src="evidencias/playwright/18-registro-publico-alumno.png" alt="Registro público de alumno">
<figcaption>Registro público de alumnos; docentes y administradores los crea el ADMIN.</figcaption>
</figure>

</div>

---

**Autor:** Russ Jack Tapia Apaza  
**Repositorio:** https://github.com/russ-jack/Sistema_educativo_final.git

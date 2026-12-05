# Puesta en marcha paso a paso con MySQL Workbench

## 1. Abrir la conexión

1. Abre **MySQL Workbench**.
2. Entra a **Local instance MySQL80**.
3. Datos de la conexión guardada: host `localhost`, puerto `3307`, usuario `root`.
4. Si pide contraseña, utiliza la contraseña de `root` configurada durante la instalación de MySQL.

## 2. Crear el usuario de la aplicación

En una pestaña SQL de Workbench, ejecuta una sola vez (cambia `TU_PASSWORD_SEGURA` por una contraseña local):

```sql
CREATE USER IF NOT EXISTS 'idat_app'@'localhost'
IDENTIFIED BY 'TU_PASSWORD_SEGURA';

GRANT ALL PRIVILEGES ON bd_final.* TO 'idat_app'@'localhost';
FLUSH PRIVILEGES;
```

No es necesario compartir la contraseña de `root`. Esta cuenta local es exclusiva para el proyecto académico y se pasa al backend por variable de entorno, nunca dentro del repositorio.

## 3. Crear la base y las once tablas

**Advertencia:** el siguiente script reconstruye `bd_final` y elimina sus datos anteriores. Haz copia si necesitas conservarlos.

1. En Workbench, selecciona **File → Open SQL Script**.
2. Abre `database/bd_final.sql` (ruta relativa a la carpeta del proyecto).
3. Ejecuta todo con el icono de rayo.
4. Abre en el panel izquierdo **Schemas → bd_final → Tables**. Deben aparecer las **11 tablas**:
   - `rol`
   - `usuario`
   - `docente`
   - `alumno`
   - `seccion`
   - `curso`
   - `asignacion_curso`
   - `matricula`
   - `nota_curso`
   - `horario_curso`
   - `solicitud`

Si ya tenías las 9 tablas originales, aplica solo las migraciones no destructivas, en este orden:

1. `database/bd_final_upgrade_horarios_solicitudes.sql` (crea `horario_curso` y `solicitud`).
2. `database/bd_final_upgrade_matricula.sql` (añade `solicitud.id_seccion`, su llave foránea y el tipo `MATRICULA`).

Ambas son idempotentes: puedes ejecutarlas más de una vez sin perder datos.

## 4. Configuración del backend

El archivo `backend/src/main/resources/application.properties` contiene:

- Puerto backend: `9090`.
- Base: `bd_final`.
- MySQL: `localhost:3307`.
- Usuario: `idat_app`.
- Contraseña: se lee de `DB_PASSWORD`.
- Secreto JWT: se lee de `JWT_SECRET` (mínimo 64 caracteres).

## 5. Iniciar el backend

En PowerShell, desde la carpeta `backend`:

```powershell
cd backend
$env:DB_PASSWORD = 'TU_PASSWORD_SEGURA'
$env:JWT_SECRET = 'una_clave_de_al_menos_64_caracteres'
.\iniciar-backend.ps1
```

El script usa el JDK 21 disponible (`JAVA_HOME` o el `java` del PATH), solicita la contraseña si no está definida y genera el secreto JWT si falta. No instala Java globalmente.

Espera un mensaje similar a:

```text
Started T10AngularFinalApiV2Application
```

Al arrancar, se insertan los datos demo sin duplicarlos: 3 roles, 4 usuarios, 2 secciones, 3 cursos, 2 asignaciones, 2 matrículas, 2 notas y 3 horarios.

## 6. Comprobar en Workbench

Ejecuta:

```sql
USE bd_final;

SHOW TABLES;

SELECT * FROM rol;
SELECT * FROM usuario;
SELECT * FROM curso;
SELECT * FROM horario_curso;
SELECT * FROM nota_curso;
```

También puedes ejecutar el archivo `database/consultas_verificacion.sql`.

## 7. Probar el login del backend

Con el backend en ejecución, abre otra PowerShell y ejecuta:

```powershell
$body = @{
  dni = '00000000'
  contrasena = 'admin123'
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri 'http://localhost:9090/api/auth/login' `
  -ContentType 'application/json' `
  -Body $body
```

Debe devolver un objeto con `token`, `rol: ADMIN` e `idUsuario: 1`.

## 8. Iniciar el frontend y ejecutar las pruebas

```powershell
cd frontend
npm install
npm start
```

En otra terminal:

```powershell
cd frontend
npx playwright test --headed
```

Las capturas se guardan en `evidencias/playwright/`.

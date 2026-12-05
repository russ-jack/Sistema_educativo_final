# Evidencias de Playwright

Capturas de los **14 escenarios E2E** ejecutados contra la aplicación real (Angular en `localhost:4200`, Spring Boot en `localhost:9090` y MySQL en `localhost:3307`). Se generan automáticamente en cada ejecución; las imágenes de esta carpeta corresponden a la última corrida, con **14/14 pruebas aprobadas**.

## Capturas por escenario

| Archivo | Escenario | Qué evidencia |
|---|---|---|
| `01-login.png` | PF-01 | Rechazo de credenciales incorrectas con mensaje visible |
| `02-ruta-404.png` | PF-05 | Vista para una ruta inexistente |
| `03-admin-usuarios-crud.png` | PF-06 | ADMIN crea, edita y elimina un alumno |
| `04-curso-detalle-parametrizado.png` | PF-07 | Detalle de curso con ruta parametrizada `cursos/:id` |
| `05-admin-asignacion-curso.png` | PF-08 | Asignación de docente a un curso |
| `06-admin-matricula.png` | PF-08 | Matrícula registrada por el ADMIN |
| `07-docente-tercera-nota.png` | PF-03/PF-04 | DOCENTE registra y edita la tercera nota y ve el promedio |
| `08-cuarta-nota-rechazada.png` | PF-03/PF-04 | La cuarta evaluación se rechaza |
| `09-alumno-promedio.png` | PF-02/PF-04 | ALUMNO consulta su promedio ponderado |
| `10-alumno-acceso-denegado.png` | PF-02/PF-04 | Acceso denegado a una ruta de administrador |
| `11-quinta-matricula-advertencia.png` | PF-09 | Advertencia al llegar a la quinta matrícula activa |
| `12-sexta-matricula-bloqueada.png` | PF-09 | Bloqueo de la sexta matrícula |
| `13-conflicto-horario.png` | PF-10 | Error visual al crear un horario que se cruza |
| `14-solicitud-cambio-horario.png` | PF-11 | DOCENTE solicita un cambio de horario |
| `15-aprobacion-cambio-horario.png` | PF-11 | ADMIN aprueba el cambio de horario |
| `16-solicitud-rectificacion.png` | PF-12 | ALUMNO solicita una rectificación de curso |
| `17-aprobacion-rectificacion.png` | PF-12 | DOCENTE aprueba la rectificación |
| `18-registro-publico-alumno.png` | PF-13 | Formulario público de registro de alumno |
| `19-oferta-academica.png` | PF-13 | Oferta académica con secciones, docentes, horarios y cupos |
| `20-solicitud-matricula-enviada.png` | PF-14 | ALUMNO envía su solicitud de matrícula |
| `21-mi-clase-solicitud-pendiente.png` | PF-14 | DOCENTE ve la solicitud pendiente en **Mi Clase** |
| `22-mi-clase-alumno-aprobado.png` | PF-14 | El alumno aprobado aparece en la lista de la clase |
| `23-docente-editar-nota.png` | PF-15 | El botón **Editar** lleva al formulario de la nota y lo resalta |

## Reproducir

Desde `frontend/`, con el backend y la base de datos en ejecución:

```powershell
npx playwright test --headed
```

`resultados.json` resume la ejecución. Los artefactos temporales (`test-results/`, `reporte-html/`) se regeneran al correr las pruebas y no se versionan. Las pruebas crean y eliminan sus propios datos temporales (cursos, usuarios, asignaciones y matrículas) para no alterar los datos semilla.

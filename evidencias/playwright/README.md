# Evidencias de Playwright

Esta carpeta contiene las capturas de los **11 escenarios E2E** ejecutados con navegador visible contra MySQL real:

- `01-login.png` … `10-alumno-acceso-denegado.png`: flujos base (login, 404, usuarios, cursos, matrículas, notas y permisos).
- `11-quinta-matricula-advertencia.png` … `17-aprobacion-rectificacion.png`: reglas nuevas de matrículas, horarios y rectificaciones.

`resultados.json` resume la ejecución de Playwright. Los artefactos temporales (`test-results/`, `reporte-html/`) se regeneran al ejecutar las pruebas y no se versionan.

Para reproducir las pruebas, sigue las instrucciones del README raíz y ejecuta desde `frontend/`:

```powershell
npx playwright test --headed
```

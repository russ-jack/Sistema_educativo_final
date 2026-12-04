# Configuración de bd_final en MySQL Workbench

## 1. Abrir la conexión existente

1. Abre **MySQL Workbench**.
2. Entra a **Local instance MySQL80** (`localhost`, puerto `3307`, usuario `root`).
3. Si Workbench solicita la contraseña, usa la que configuraste al instalar MySQL. No la compartas en el informe ni por chat.

## 2. Crear un usuario local para la aplicación

En una pestaña SQL, ejecuta:

```sql
CREATE USER IF NOT EXISTS 'idat_app'@'localhost'
IDENTIFIED BY 'TU_PASSWORD_SEGURA';

GRANT ALL PRIVILEGES ON bd_final.* TO 'idat_app'@'localhost';
FLUSH PRIVILEGES;
```

Es una credencial de desarrollo local, no una contraseña de producción. El backend la recibirá mediante variables de entorno para no publicarla en `application.properties`.

## 3. Crear el modelo académico y sus extensiones

1. Haz una copia de seguridad si `bd_final` ya contiene datos.
2. Abre `database/bd_final.sql` en Workbench.
3. Ejecuta el script completo con el icono de rayo.
4. El script reconstruye `bd_final` y crea las 9 tablas académicas originales (`rol`, `usuario`, `docente`, `alumno`, `seccion`, `curso`, `asignacion_curso`, `matricula`, `nota_curso`) más `horario_curso` y `solicitud`, además de restricciones y triggers.
5. Al arrancar el backend, `DataInitializer` completa los usuarios y datos académicos demo sin duplicarlos.

## 4. Verificar

Abre y ejecuta `database/consultas_verificacion.sql`. Debes obtener:

- 11 tablas InnoDB.
- 3 roles.
- 4 usuarios demo después de iniciar el backend.
- 2 secciones, 3 cursos, 2 asignaciones, 2 matrículas y 2 notas iniciales.
- 2 triggers que bloquean una cuarta evaluación (en inserción y en actualización).

## 5. Probar una inserción desde Workbench (opcional)

No insertes IDs manualmente: son `AUTO_INCREMENT`. Las altas principales deben realizarse desde los formularios del frontend para comprobar todo el flujo Angular → API → MySQL. Las pruebas Playwright generan y limpian sus propios registros.

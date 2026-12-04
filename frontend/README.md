# Frontend — IDAT Académico

SPA standalone desarrollada con Angular 22, TypeScript, Reactive Forms, Router, HttpClient y JWT. Consume la API Spring Boot disponible en `http://localhost:9090/api`.

## Requisitos

- Node.js 22.22.3+, 24.15.0+ o 26+.
- npm.
- Backend en ejecución para las pruebas E2E.

## Instalación y ejecución

```powershell
npm ci
npm start
```

Abre `http://localhost:4200/login`. El servidor permite únicamente los hosts locales `localhost` y `127.0.0.1`.

## Verificación

```powershell
npm test -- --watch=false
npm run build
npx playwright install chromium
npm run test:e2e
```

Para ver el navegador durante las pruebas:

```powershell
npm run test:e2e:headed
```

Las capturas y reportes se almacenan en `../evidencias/playwright/`. Las pruebas E2E necesitan el frontend y el backend activos. El proyecto no usa `ng e2e`; Playwright se ejecuta mediante los scripts anteriores.

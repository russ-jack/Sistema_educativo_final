import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div style="min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px;">
      <div class="card" style="max-width: 440px; text-align: center; padding: 36px;">
        <h1 style="margin: 0; font-size: 3rem; color: var(--danger);">403</h1>
        <h2 style="margin: 8px 0;">Acceso Denegado</h2>
        <p style="color: var(--text-muted); margin-bottom: 20px;">
          No cuentas con los permisos necesarios para acceder a esta sección según tu rol de usuario.
        </p>
        <a routerLink="/dashboard" class="btn btn-primary">Volver al Dashboard</a>
      </div>
    </div>
  `
})
export class AccessDenied {}

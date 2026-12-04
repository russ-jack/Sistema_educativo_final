import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div style="min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px;">
      <div class="card" style="max-width: 440px; text-align: center; padding: 36px;">
        <h1 style="margin: 0; font-size: 3rem; color: var(--primary);">404</h1>
        <h2 style="margin: 8px 0;">Página No Encontrada</h2>
        <p style="color: var(--text-muted); margin-bottom: 20px;">
          La ruta solicitada no existe dentro de la aplicación.
        </p>
        <a routerLink="/dashboard" class="btn btn-primary">Ir al Inicio</a>
      </div>
    </div>
  `
})
export class NotFound {}

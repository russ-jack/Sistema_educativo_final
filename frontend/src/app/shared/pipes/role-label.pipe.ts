import { Pipe, PipeTransform } from '@angular/core';
import { RolNombre } from '../../core/models/auth.model';

@Pipe({
  name: 'roleLabel',
  standalone: true
})
export class RoleLabelPipe implements PipeTransform {
  private readonly labels: Record<RolNombre, string> = {
    ADMIN: 'Administrador',
    DOCENTE: 'Docente',
    ALUMNO: 'Alumno'
  };

  transform(value: RolNombre | string | null | undefined): string {
    if (!value) return 'Sin rol';
    return this.labels[value as RolNombre] ?? value;
  }
}

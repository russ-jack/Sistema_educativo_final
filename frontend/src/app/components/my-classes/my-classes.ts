import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { AcademicRequestService } from '../../core/services/academic-request.service';
import {
  MiClaseResponse,
  MiClaseSeccion,
  MiClaseSolicitud,
  OfertaHorario
} from '../../core/models/academic-request.model';

type DecisionRevision = 'APROBADA' | 'RECHAZADA';

function nonBlank(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  return typeof value === 'string' && value.trim().length === 0 ? { blank: true } : null;
}

interface RevisionSeleccionada {
  clase: MiClaseSeccion;
  solicitud: MiClaseSolicitud;
  decision: DecisionRevision;
}

@Component({
  selector: 'app-my-classes',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './my-classes.html',
  styleUrls: ['./my-classes.css']
})
export class MyClasses implements OnInit {
  data: MiClaseResponse | null = null;
  loading = true;
  submitting = false;
  feedbackMessage = '';
  errorMessage = '';
  seleccion: RevisionSeleccionada | null = null;
  revisionForm!: FormGroup;

  constructor(
    private fb: FormBuilder,
    private academicRequestService: AcademicRequestService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.revisionForm = this.fb.group({
      comentarioRevision: ['', [Validators.required, nonBlank, Validators.maxLength(1000)]]
    });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.academicRequestService.getMiClase().subscribe({
      next: (data: MiClaseResponse) => {
        this.data = data;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loading = false;
        this.errorMessage = err.message || 'No se pudo cargar tu clase.';
        this.cdr.detectChanges();
      }
    });
  }

  abrirRevision(clase: MiClaseSeccion, solicitud: MiClaseSolicitud, decision: DecisionRevision): void {
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.seleccion = { clase, solicitud, decision };
    this.revisionForm.reset({
      comentarioRevision: decision === 'APROBADA'
        ? 'Solicitud aprobada por el docente de la sección.'
        : ''
    });
  }

  cancelarRevision(): void {
    this.seleccion = null;
    this.revisionForm.reset({ comentarioRevision: '' });
  }

  confirmarRevision(): void {
    const seleccion = this.seleccion;
    if (!seleccion || this.revisionForm.invalid) {
      this.revisionForm.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.academicRequestService.revisarSolicitud(seleccion.solicitud.idSolicitud, {
      decision: seleccion.decision,
      comentarioRevision: String(this.revisionForm.value.comentarioRevision ?? '').trim()
    }).subscribe({
      next: () => {
        this.submitting = false;
        this.feedbackMessage = seleccion.decision === 'APROBADA'
          ? 'Matrícula aprobada. El alumno ya aparece en el listado de la sección.'
          : 'Solicitud rechazada. El alumno verá el motivo en su historial.';
        this.cancelarRevision();
        this.load();
      },
      error: (err: Error) => {
        this.submitting = false;
        this.errorMessage = err.message || 'No se pudo registrar la revisión.';
        this.cdr.detectChanges();
      }
    });
  }

  nombreAlumno(solicitud: MiClaseSolicitud): string {
    return `${solicitud.solicitante.nombre} ${solicitud.solicitante.apellido}`.trim();
  }

  horarioLabel(horario: OfertaHorario): string {
    return `${this.diaLabel(horario.diaSemana)} ${this.shortTime(horario.horaInicio)}-${this.shortTime(horario.horaFin)}${horario.aula ? ' · ' + horario.aula : ''}`;
  }

  diaLabel(dia: string): string {
    const labels: Record<string, string> = {
      LUNES: 'Lun',
      MARTES: 'Mar',
      MIERCOLES: 'Mié',
      JUEVES: 'Jue',
      VIERNES: 'Vie',
      SABADO: 'Sáb',
      DOMINGO: 'Dom'
    };
    return labels[dia] ?? dia;
  }

  shortTime(value: string | null | undefined): string {
    return value ? value.slice(0, 5) : '--:--';
  }
}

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
  OfertaAcademica,
  OfertaCurso,
  OfertaHorario,
  OfertaSeccion,
  Solicitud
} from '../../core/models/academic-request.model';

function nonBlank(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  return typeof value === 'string' && value.trim().length === 0 ? { blank: true } : null;
}

@Component({
  selector: 'app-academic-offer',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './academic-offer.html',
  styleUrls: ['./academic-offer.css']
})
export class AcademicOffer implements OnInit {
  oferta: OfertaAcademica | null = null;
  periodos: string[] = [];
  periodoSeleccionado = '';
  secciones: OfertaSeccion[] = [];
  solicitudes: Solicitud[] = [];

  loading = true;
  loadingSolicitudes = false;
  submitting = false;
  seleccion: OfertaSeccion | null = null;
  motivoForm!: FormGroup;
  feedbackMessage = '';
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private academicRequestService: AcademicRequestService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.motivoForm = this.fb.group({
      motivo: ['', [Validators.required, nonBlank, Validators.maxLength(1000)]]
    });
    this.loadOferta();
    this.loadSolicitudes();
  }

  get limite(): number {
    return this.oferta?.limiteMatriculas ?? 5;
  }

  get matriculasActivasPeriodo(): number {
    if (this.secciones.length > 0) return this.secciones[0].matriculasActivasPeriodo;
    return this.oferta?.matriculasActivas ?? 0;
  }

  get porcentajeMatriculas(): number {
    return Math.min(100, Math.round((this.matriculasActivasPeriodo / this.limite) * 100));
  }

  get solicitudesMatricula(): Solicitud[] {
    return this.solicitudes.filter(solicitud => solicitud.tipo === 'MATRICULA');
  }

  loadOferta(): void {
    this.loading = true;
    this.errorMessage = '';
    this.academicRequestService.getOfertaAcademica().subscribe({
      next: (data: OfertaAcademica) => {
        this.oferta = data;
        this.periodos = data.periodos ?? [];
        this.periodoSeleccionado = data.periodoActual ?? this.periodos[0] ?? '';
        this.aplicarFiltro();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loading = false;
        this.errorMessage = err.message || 'No se pudo cargar la oferta académica.';
        this.cdr.detectChanges();
      }
    });
  }

  loadSolicitudes(): void {
    this.loadingSolicitudes = true;
    this.academicRequestService.getSolicitudes().subscribe({
      next: (data: Solicitud[]) => {
        this.solicitudes = data;
        this.loadingSolicitudes = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loadingSolicitudes = false;
        this.errorMessage = err.message || 'No se pudieron cargar tus solicitudes.';
        this.cdr.detectChanges();
      }
    });
  }

  seleccionarPeriodo(periodo: string): void {
    this.periodoSeleccionado = periodo;
    this.aplicarFiltro();
  }

  abrirSolicitud(seccion: OfertaSeccion): void {
    if (!this.puedeSolicitar(seccion)) return;
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.seleccion = seccion;
    this.motivoForm.reset({
      motivo: `Deseo matricularme en la sección ${seccion.nombreSeccion} del periodo ${seccion.periodoAcademico}.`
    });
  }

  cerrarSolicitud(): void {
    this.seleccion = null;
    this.motivoForm.reset({ motivo: '' });
  }

  confirmarSolicitud(): void {
    const seccion = this.seleccion;
    if (!seccion || this.motivoForm.invalid) {
      this.motivoForm.markAllAsTouched();
      return;
    }

    this.submitting = true;
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.academicRequestService.createSolicitud({
      tipo: 'MATRICULA',
      idSeccion: seccion.idSeccion,
      motivo: String(this.motivoForm.value.motivo ?? '').trim()
    }).subscribe({
      next: () => {
        this.submitting = false;
        this.feedbackMessage = 'Solicitud enviada. El docente de la sección la revisará y verás el resultado en esta página.';
        this.cerrarSolicitud();
        this.loadOferta();
        this.loadSolicitudes();
      },
      error: (err: Error) => {
        this.submitting = false;
        this.errorMessage = err.message || 'No se pudo enviar la solicitud de matrícula.';
        this.cdr.detectChanges();
      }
    });
  }

  puedeSolicitar(seccion: OfertaSeccion): boolean {
    return seccion.estado
      && !seccion.yaMatriculado
      && !seccion.solicitudPendiente
      && seccion.cuposDisponibles > 0
      && this.matriculasActivasPeriodo < this.limite;
  }

  motivoNoDisponible(seccion: OfertaSeccion): string {
    if (seccion.yaMatriculado) return 'Ya estás matriculado';
    if (seccion.solicitudPendiente) return 'Solicitud pendiente';
    if (seccion.cuposDisponibles <= 0) return 'Sin cupos disponibles';
    if (this.matriculasActivasPeriodo >= this.limite) return 'Límite de 5 alcanzado';
    return 'No disponible';
  }

  capacidadPorcentaje(seccion: OfertaSeccion): number {
    if (!seccion.capacidadMaxima) return 0;
    return Math.min(100, Math.round((seccion.matriculados / seccion.capacidadMaxima) * 100));
  }

  docentesLabel(curso: OfertaCurso): string {
    if (!curso.docentes || curso.docentes.length === 0) return 'Docente por asignar';
    return curso.docentes.map(docente => docente.nombre).join(', ');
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

  estadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      PENDIENTE: 'Pendiente',
      APROBADA: 'Aprobada',
      RECHAZADA: 'Rechazada'
    };
    return labels[estado] ?? estado;
  }

  estadoBadgeClass(estado: string): string {
    const classes: Record<string, string> = {
      PENDIENTE: 'badge-pendiente',
      APROBADA: 'badge-activo',
      RECHAZADA: 'badge-inactivo'
    };
    return classes[estado] ?? 'badge-neutral';
  }

  private aplicarFiltro(): void {
    this.secciones = (this.oferta?.secciones ?? []).filter(
      seccion => seccion.periodoAcademico === this.periodoSeleccionado
    );
  }
}

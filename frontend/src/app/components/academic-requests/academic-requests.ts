import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AcademicRequestService } from '../../core/services/academic-request.service';
import { CourseService } from '../../core/services/course.service';
import { EnrollmentService } from '../../core/services/enrollment.service';
import { AuthService } from '../../core/services/auth.service';
import { RolNombre } from '../../core/models/auth.model';
import { Course } from '../../core/models/course.model';
import { Matricula } from '../../core/models/enrollment.model';
import {
  DecisionRevision,
  DiaSemana,
  EstadoSolicitud,
  HorarioCurso,
  HorarioPayload,
  Solicitud,
  SolicitudPayload,
  TipoSolicitud
} from '../../core/models/academic-request.model';

@Component({
  selector: 'app-academic-requests',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './academic-requests.html',
  styleUrls: ['./academic-requests.css']
})
export class AcademicRequests implements OnInit {
  readonly diasSemana: ReadonlyArray<{ value: DiaSemana; label: string }> = [
    { value: 'LUNES', label: 'Lunes' },
    { value: 'MARTES', label: 'Martes' },
    { value: 'MIERCOLES', label: 'Miércoles' },
    { value: 'JUEVES', label: 'Jueves' },
    { value: 'VIERNES', label: 'Viernes' },
    { value: 'SABADO', label: 'Sábado' },
    { value: 'DOMINGO', label: 'Domingo' }
  ];

  role: RolNombre | null = null;
  horarios: HorarioCurso[] = [];
  solicitudes: Solicitud[] = [];
  cursosCatalogo: Course[] = [];
  cursosAsignados: Course[] = [];
  matriculas: Matricula[] = [];

  horarioForm!: FormGroup;
  cambioHorarioForm!: FormGroup;
  rectificacionForm!: FormGroup;
  revisionForm!: FormGroup;

  loadingHorarios = false;
  loadingSolicitudes = false;
  loadingCatalogo = false;
  loadingAsignaciones = false;
  loadingMatriculas = false;
  submittingHorario = false;
  submittingSolicitud = false;
  submittingRevision = false;
  deletingHorarioId: number | null = null;

  solicitudEnRevision: Solicitud | null = null;
  decisionRevision: DecisionRevision | null = null;
  feedbackMessage = '';
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private academicRequestService: AcademicRequestService,
    private courseService: CourseService,
    private enrollmentService: EnrollmentService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initForms();
    this.role = this.authService.getUserRole();
    this.loadData();
  }

  get solicitudesVisibles(): Solicitud[] {
    // El backend ya limita esta colección: propias del docente y rectificaciones asignadas.
    return this.solicitudes;
  }

  private initForms(): void {
    this.horarioForm = this.fb.group({
      idCurso: [null, [Validators.required]],
      diaSemana: ['LUNES', [Validators.required]],
      horaInicio: ['18:00', [Validators.required]],
      horaFin: ['20:00', [Validators.required]],
      aula: ['', [Validators.required, Validators.maxLength(80)]]
    });

    this.cambioHorarioForm = this.fb.group({
      idCurso: [null, [Validators.required]],
      diaSemana: ['LUNES', [Validators.required]],
      horaInicio: ['18:00', [Validators.required]],
      horaFin: ['20:00', [Validators.required]],
      aula: ['', [Validators.required, Validators.maxLength(80)]],
      motivo: ['', [Validators.required, Validators.maxLength(1000)]]
    });

    this.rectificacionForm = this.fb.group({
      idMatricula: [null, [Validators.required]],
      idCursoDestino: [null, [Validators.required]],
      motivo: ['', [Validators.required, Validators.maxLength(1000)]]
    });

    this.revisionForm = this.fb.group({
      comentarioRevision: ['', [Validators.required, Validators.maxLength(1000)]]
    });
  }

  private loadData(): void {
    this.errorMessage = '';
    if (!this.role) {
      this.errorMessage = 'Tu sesión no tiene un rol válido para consultar horarios y solicitudes.';
      return;
    }

    this.loadHorarios();
    this.loadSolicitudes();

    if (this.role === 'ADMIN') {
      this.loadCatalogo();
      return;
    }

    if (this.role === 'DOCENTE') {
      const idDocente = this.authService.getIdDocente();
      if (!idDocente) {
        this.errorMessage = 'No se pudo identificar tu perfil de docente. Vuelve a iniciar sesión o contacta al administrador.';
        return;
      }
      this.loadAsignaciones(idDocente);
      return;
    }

    const idAlumno = this.authService.getIdAlumno();
    if (!idAlumno) {
      this.errorMessage = 'No se pudo identificar tu perfil de alumno. Vuelve a iniciar sesión o contacta al administrador.';
      return;
    }
    this.loadMatriculas(idAlumno);
    this.loadCatalogo();
  }

  loadHorarios(): void {
    this.loadingHorarios = true;
    this.academicRequestService.getHorarios().subscribe({
      next: data => {
        this.horarios = data;
        this.loadingHorarios = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loadingHorarios = false;
        this.showError(err, 'No se pudieron cargar los horarios.');
      }
    });
  }

  loadSolicitudes(): void {
    this.loadingSolicitudes = true;
    this.academicRequestService.getSolicitudes().subscribe({
      next: data => {
        this.solicitudes = data;
        this.loadingSolicitudes = false;
        if (this.solicitudEnRevision) {
          const actualizada = data.find(
            solicitud => solicitud.idSolicitud === this.solicitudEnRevision?.idSolicitud
          );
          if (!actualizada || actualizada.estado !== 'PENDIENTE') {
            this.cancelarRevision();
          }
        }
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loadingSolicitudes = false;
        this.showError(err, 'No se pudieron cargar las solicitudes.');
      }
    });
  }

  private loadCatalogo(): void {
    this.loadingCatalogo = true;
    this.courseService.getCatalogo().subscribe({
      next: data => {
        this.cursosCatalogo = data.filter(curso => curso.estado !== false);
        this.loadingCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loadingCatalogo = false;
        this.showError(err, 'No se pudo cargar el catálogo de cursos activos.');
      }
    });
  }

  private loadAsignaciones(idDocente: number): void {
    this.loadingAsignaciones = true;
    this.courseService.getAsignacionesByDocente(idDocente).subscribe({
      next: asignaciones => {
        const cursosPorId = new Map<number, Course>();
        asignaciones
          .filter(asignacion => asignacion.estado !== false && asignacion.curso?.estado !== false)
          .forEach(asignacion => {
            const curso = asignacion.curso;
            if (curso?.idCurso !== undefined) {
              cursosPorId.set(curso.idCurso, curso);
            }
          });
        this.cursosAsignados = Array.from(cursosPorId.values());
        this.loadingAsignaciones = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loadingAsignaciones = false;
        this.showError(err, 'No se pudieron cargar tus cursos asignados.');
      }
    });
  }

  private loadMatriculas(idAlumno: number): void {
    this.loadingMatriculas = true;
    this.enrollmentService.getMatriculasByAlumno(idAlumno).subscribe({
      next: data => {
        this.matriculas = data.filter(matricula => matricula.estado !== false);
        this.loadingMatriculas = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loadingMatriculas = false;
        this.showError(err, 'No se pudieron cargar tus matrículas.');
      }
    });
  }

  onSubmitHorario(): void {
    if (this.role !== 'ADMIN') return;
    if (this.horarioForm.invalid) {
      this.horarioForm.markAllAsTouched();
      return;
    }

    const raw = this.horarioForm.value;
    const horaInicio = this.toApiTime(raw.horaInicio);
    const horaFin = this.toApiTime(raw.horaFin);
    if (!this.isValidTimeRange(horaInicio, horaFin)) return;
    if (!this.hasText(raw.aula)) {
      this.errorMessage = 'El aula es obligatoria.';
      return;
    }

    const payload: HorarioPayload = {
      idCurso: Number(raw.idCurso),
      diaSemana: raw.diaSemana as DiaSemana,
      horaInicio,
      horaFin,
      aula: raw.aula.trim()
    };
    if (!this.isValidId(payload.idCurso)) {
      this.errorMessage = 'Selecciona un curso válido.';
      return;
    }

    this.feedbackMessage = '';
    this.errorMessage = '';
    this.submittingHorario = true;
    this.academicRequestService.createHorario(payload).subscribe({
      next: () => {
        this.submittingHorario = false;
        this.feedbackMessage = 'Horario creado correctamente.';
        this.resetHorarioForm();
        this.loadHorarios();
      },
      error: (err: Error) => {
        this.submittingHorario = false;
        this.showError(err, 'No se pudo crear el horario.');
      }
    });
  }

  onDeleteHorario(idHorario: number): void {
    if (this.role !== 'ADMIN') return;
    if (!confirm('¿Eliminar este horario?')) return;

    this.feedbackMessage = '';
    this.errorMessage = '';
    this.deletingHorarioId = idHorario;
    this.academicRequestService.deleteHorario(idHorario).subscribe({
      next: () => {
        this.deletingHorarioId = null;
        this.feedbackMessage = 'Horario eliminado correctamente.';
        this.loadHorarios();
      },
      error: (err: Error) => {
        this.deletingHorarioId = null;
        this.showError(err, 'No se pudo eliminar el horario.');
      }
    });
  }

  onSubmitCambioHorario(): void {
    if (this.role !== 'DOCENTE') return;
    if (this.cambioHorarioForm.invalid) {
      this.cambioHorarioForm.markAllAsTouched();
      return;
    }

    const raw = this.cambioHorarioForm.value;
    const idCurso = Number(raw.idCurso);
    const horaInicio = this.toApiTime(raw.horaInicio);
    const horaFin = this.toApiTime(raw.horaFin);
    if (!this.isValidTimeRange(horaInicio, horaFin)) return;
    if (!this.cursosAsignados.some(curso => curso.idCurso === idCurso)) {
      this.errorMessage = 'Solo puedes solicitar cambios para tus cursos asignados.';
      return;
    }
    if (!this.hasText(raw.aula) || !this.hasText(raw.motivo)) {
      this.errorMessage = 'El aula y el motivo son obligatorios.';
      return;
    }

    const payload: SolicitudPayload = {
      tipo: 'CAMBIO_HORARIO',
      idCurso,
      diaSemana: raw.diaSemana as DiaSemana,
      horaInicio,
      horaFin,
      aula: raw.aula.trim(),
      motivo: raw.motivo.trim()
    };
    this.submitSolicitud(payload);
  }

  onSubmitRectificacion(): void {
    if (this.role !== 'ALUMNO') return;
    if (this.rectificacionForm.invalid) {
      this.rectificacionForm.markAllAsTouched();
      return;
    }

    const raw = this.rectificacionForm.value;
    const idMatricula = Number(raw.idMatricula);
    const idCursoDestino = Number(raw.idCursoDestino);
    if (!this.matriculas.some(matricula => matricula.idMatricula === idMatricula)) {
      this.errorMessage = 'Selecciona una de tus matrículas activas.';
      return;
    }
    if (!this.cursosCatalogo.some(curso => curso.idCurso === idCursoDestino)) {
      this.errorMessage = 'Selecciona un curso destino activo del catálogo.';
      return;
    }
    if (!this.hasText(raw.motivo)) {
      this.errorMessage = 'Explica el motivo de la rectificación.';
      return;
    }

    const payload: SolicitudPayload = {
      tipo: 'RECTIFICACION_CURSO',
      idMatricula,
      idCursoDestino,
      motivo: raw.motivo.trim()
    };
    this.submitSolicitud(payload);
  }

  private submitSolicitud(payload: SolicitudPayload): void {
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.submittingSolicitud = true;
    this.academicRequestService.createSolicitud(payload).subscribe({
      next: () => {
        this.submittingSolicitud = false;
        const mensajes: Record<TipoSolicitud, string> = {
          CAMBIO_HORARIO: 'Solicitud de cambio de horario enviada correctamente.',
          RECTIFICACION_CURSO: 'Solicitud de rectificación enviada correctamente.',
          MATRICULA: 'Solicitud de matrícula enviada correctamente.'
        };
        this.feedbackMessage = mensajes[payload.tipo];
        this.resetSolicitudForm(payload.tipo);
        this.loadSolicitudes();
      },
      error: (err: Error) => {
        this.submittingSolicitud = false;
        this.showError(err, 'No se pudo enviar la solicitud.');
      }
    });
  }

  abrirRevision(solicitud: Solicitud, decision: DecisionRevision): void {
    if (!this.canReview(solicitud)) return;
    this.feedbackMessage = '';
    this.errorMessage = '';
    this.solicitudEnRevision = solicitud;
    this.decisionRevision = decision;
    this.revisionForm.reset({ comentarioRevision: '' });
  }

  cancelarRevision(): void {
    this.solicitudEnRevision = null;
    this.decisionRevision = null;
    this.revisionForm.reset({ comentarioRevision: '' });
  }

  onSubmitRevision(): void {
    const solicitud = this.solicitudEnRevision;
    const decision = this.decisionRevision;
    if (!solicitud || !decision || !this.canReview(solicitud)) return;
    if (this.revisionForm.invalid) {
      this.revisionForm.markAllAsTouched();
      return;
    }

    const comentarioRevision = String(this.revisionForm.value.comentarioRevision ?? '').trim();
    if (!comentarioRevision) {
      this.errorMessage = 'Escribe un comentario para completar la revisión.';
      return;
    }

    this.feedbackMessage = '';
    this.errorMessage = '';
    this.submittingRevision = true;
    this.academicRequestService.revisarSolicitud(solicitud.idSolicitud, {
      decision,
      comentarioRevision
    }).subscribe({
      next: () => {
        this.submittingRevision = false;
        this.feedbackMessage = decision === 'APROBADA'
          ? 'Solicitud aprobada correctamente.'
          : 'Solicitud rechazada correctamente.';
        this.cancelarRevision();
        this.loadSolicitudes();
      },
      error: (err: Error) => {
        this.submittingRevision = false;
        this.showError(err, 'No se pudo registrar la revisión.');
      }
    });
  }

  canReview(solicitud: Solicitud): boolean {
    if (solicitud.estado !== 'PENDIENTE') return false;
    if (this.role === 'ADMIN') return true;
    return this.role === 'DOCENTE'
      && (solicitud.tipo === 'RECTIFICACION_CURSO' || solicitud.tipo === 'MATRICULA');
  }

  tipoLabel(tipo: TipoSolicitud): string {
    const labels: Record<TipoSolicitud, string> = {
      CAMBIO_HORARIO: 'Cambio de horario',
      RECTIFICACION_CURSO: 'Rectificación de curso',
      MATRICULA: 'Solicitud de matrícula'
    };
    return labels[tipo] ?? tipo;
  }

  estadoLabel(estado: EstadoSolicitud): string {
    const labels: Record<EstadoSolicitud, string> = {
      PENDIENTE: 'Pendiente',
      APROBADA: 'Aprobada',
      RECHAZADA: 'Rechazada'
    };
    return labels[estado];
  }

  estadoBadgeClass(estado: EstadoSolicitud): string {
    const classes: Record<EstadoSolicitud, string> = {
      PENDIENTE: 'badge-pendiente',
      APROBADA: 'badge-activo',
      RECHAZADA: 'badge-inactivo'
    };
    return classes[estado];
  }

  cursoOrigen(solicitud: Solicitud): string {
    if (solicitud.tipo === 'MATRICULA' && solicitud.seccion) {
      return `Sección ${solicitud.seccion.nombreSeccion} · ${solicitud.seccion.periodoAcademico}`;
    }
    if (solicitud.curso?.nombre) return solicitud.curso.nombre;
    if (solicitud.matricula?.seccion) {
      const seccion = solicitud.matricula.seccion;
      return `Sección ${seccion.nombreSeccion} · ${seccion.periodoAcademico}`;
    }
    return 'No especificado';
  }

  cursoDestino(solicitud: Solicitud): string {
    if (solicitud.tipo !== 'RECTIFICACION_CURSO') return '—';
    return solicitud.cursoDestino?.nombre ?? 'No especificado';
  }

  horarioPropuesto(solicitud: Solicitud): string {
    const dia = solicitud.diaSemana ?? solicitud.horario?.diaSemana;
    const inicio = solicitud.horaInicio ?? solicitud.horario?.horaInicio;
    const fin = solicitud.horaFin ?? solicitud.horario?.horaFin;
    const aula = solicitud.aula ?? solicitud.horario?.aula;
    if (!dia && !inicio && !fin && !aula) return 'No aplica';

    const diaTexto = this.diasSemana.find(item => item.value === dia)?.label ?? dia ?? '';
    const horas = `${this.shortTime(inicio)} – ${this.shortTime(fin)}`;
    return `${diaTexto} · ${horas}${aula ? ` · Aula ${aula}` : ''}`;
  }

  matriculaLabel(matricula: Matricula): string {
    const seccion = matricula.seccion;
    return `Matrícula #${matricula.idMatricula} · ${seccion?.nombreSeccion ?? 'Sin sección'} · ${seccion?.periodoAcademico ?? 'Sin periodo'}`;
  }

  cursoLabel(curso: Course): string {
    const seccion = curso.seccion;
    return seccion
      ? `${curso.nombre} · ${seccion.nombreSeccion} (${seccion.periodoAcademico})`
      : curso.nombre;
  }

  shortTime(value: string | null | undefined): string {
    return value ? value.slice(0, 5) : '--:--';
  }

  private toApiTime(value: string): string {
    return value.length === 5 ? `${value}:00` : value;
  }

  private isValidTimeRange(horaInicio: string, horaFin: string): boolean {
    if (horaInicio >= horaFin) {
      this.errorMessage = 'La hora de fin debe ser posterior a la hora de inicio.';
      return false;
    }
    return true;
  }

  private resetHorarioForm(): void {
    this.horarioForm.reset({
      idCurso: null,
      diaSemana: 'LUNES',
      horaInicio: '18:00',
      horaFin: '20:00',
      aula: ''
    });
  }

  private resetSolicitudForm(tipo: TipoSolicitud): void {
    if (tipo === 'CAMBIO_HORARIO') {
      this.cambioHorarioForm.reset({
        idCurso: null,
        diaSemana: 'LUNES',
        horaInicio: '18:00',
        horaFin: '20:00',
        aula: '',
        motivo: ''
      });
      return;
    }
    this.rectificacionForm.reset({ idMatricula: null, idCursoDestino: null, motivo: '' });
  }

  private isValidId(value: number): boolean {
    return Number.isInteger(value) && value > 0;
  }

  private hasText(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
  }

  private showError(err: Error, fallback: string): void {
    this.errorMessage = err?.message || fallback;
    this.cdr.detectChanges();
  }
}

import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AcademicRequests } from './academic-requests';
import { AcademicRequestService } from '../../core/services/academic-request.service';
import { CourseService } from '../../core/services/course.service';
import { EnrollmentService } from '../../core/services/enrollment.service';
import { AuthService } from '../../core/services/auth.service';
import { RolNombre } from '../../core/models/auth.model';
import { Course } from '../../core/models/course.model';
import { AsignacionCurso, Matricula } from '../../core/models/enrollment.model';
import { HorarioCurso, Solicitud, TipoSolicitud } from '../../core/models/academic-request.model';

const course: Course = {
  idCurso: 7,
  nombre: 'Desarrollo Web',
  descripcion: 'Curso activo',
  estado: true,
  seccion: {
    idSeccion: 3,
    nombreSeccion: 'A',
    periodoAcademico: '2026-I',
    capacidadMaxima: 30,
    estado: true
  }
};

const matricula = {
  idMatricula: 42,
  estado: true,
  seccion: course.seccion
} as Matricula;

function makeSolicitud(idSolicitud: number, tipo: TipoSolicitud): Solicitud {
  const cambioHorario = tipo === 'CAMBIO_HORARIO';
  return {
    idSolicitud,
    tipo,
    estado: 'PENDIENTE',
    motivo: cambioHorario ? 'Disponibilidad del docente' : 'Cambio de disponibilidad',
    comentarioRevision: null,
    diaSemana: cambioHorario ? 'MARTES' : null,
    horaInicio: cambioHorario ? '18:00:00' : null,
    horaFin: cambioHorario ? '20:00:00' : null,
    aula: cambioHorario ? 'A-204' : null,
    fechaCreacion: '2026-12-04T10:00:00',
    fechaRevision: null,
    curso: course,
    cursoDestino: cambioHorario ? null : course,
    matricula: cambioHorario ? null : matricula,
    horario: null
  };
}

interface SetupOptions {
  idAlumno?: number | null;
  idDocente?: number | null;
  solicitudes?: Solicitud[];
}

async function setup(role: RolNombre, options: SetupOptions = {}) {
  const solicitudes = options.solicitudes ?? [];
  const academicRequestService = {
    getHorarios: vi.fn().mockReturnValue(of([])),
    getSolicitudes: vi.fn().mockReturnValue(of(solicitudes)),
    createHorario: vi.fn().mockReturnValue(of({} as HorarioCurso)),
    deleteHorario: vi.fn().mockReturnValue(of(void 0)),
    createSolicitud: vi.fn().mockReturnValue(of({} as Solicitud)),
    revisarSolicitud: vi.fn().mockReturnValue(of({} as Solicitud))
  };
  const courseService = {
    getCatalogo: vi.fn().mockReturnValue(of([course])),
    getAsignacionesByDocente: vi.fn().mockReturnValue(of([
      { curso: course, estado: true } as AsignacionCurso
    ]))
  };
  const enrollmentService = {
    getMatriculasByAlumno: vi.fn().mockReturnValue(of([matricula]))
  };
  const authService = {
    getUserRole: vi.fn().mockReturnValue(role),
    getIdDocente: vi.fn().mockReturnValue(options.idDocente === undefined ? 7 : options.idDocente),
    getIdAlumno: vi.fn().mockReturnValue(options.idAlumno === undefined ? 42 : options.idAlumno)
  };

  await TestBed.configureTestingModule({
    imports: [AcademicRequests],
    providers: [
      FormBuilder,
      { provide: AcademicRequestService, useValue: academicRequestService },
      { provide: CourseService, useValue: courseService },
      { provide: EnrollmentService, useValue: enrollmentService },
      { provide: AuthService, useValue: authService }
    ]
  }).compileComponents();

  const fixture: ComponentFixture<AcademicRequests> = TestBed.createComponent(AcademicRequests);
  fixture.detectChanges();
  const component = fixture.componentInstance;

  return {
    fixture,
    component,
    academicRequestService,
    courseService,
    enrollmentService
  };
}

describe('AcademicRequests role rendering', () => {
  it('renders direct schedule administration only for ADMIN', async () => {
    const { fixture, courseService, enrollmentService } = await setup('ADMIN');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('#create-schedule-title')).not.toBeNull();
    expect(element.querySelector('#schedule-request-title')).toBeNull();
    expect(element.querySelector('#rectification-title')).toBeNull();
    expect(courseService.getCatalogo).toHaveBeenCalledOnce();
    expect(courseService.getAsignacionesByDocente).not.toHaveBeenCalled();
    expect(enrollmentService.getMatriculasByAlumno).not.toHaveBeenCalled();
  });

  it('renders the assigned-course request form for DOCENTE', async () => {
    const { fixture, courseService, enrollmentService } = await setup('DOCENTE');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('#schedule-request-title')).not.toBeNull();
    expect(element.querySelector('#create-schedule-title')).toBeNull();
    expect(element.querySelector('#rectification-title')).toBeNull();
    expect(element.textContent).toContain('Desarrollo Web');
    expect(courseService.getAsignacionesByDocente).toHaveBeenCalledWith(7);
    expect(courseService.getCatalogo).not.toHaveBeenCalled();
    expect(enrollmentService.getMatriculasByAlumno).not.toHaveBeenCalled();
  });

  it('renders own-enrollment rectification and no review actions for ALUMNO', async () => {
    const solicitud = makeSolicitud(1, 'RECTIFICACION_CURSO');
    const { fixture, courseService, enrollmentService } = await setup('ALUMNO', {
      solicitudes: [solicitud]
    });
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('#rectification-title')).not.toBeNull();
    expect(element.querySelector('#create-schedule-title')).toBeNull();
    expect(element.querySelector('#schedule-request-title')).toBeNull();
    expect(element.textContent).toContain('Historial de mis solicitudes');
    expect(element.querySelector('[aria-label="Aprobar solicitud 1"]')).toBeNull();
    expect(enrollmentService.getMatriculasByAlumno).toHaveBeenCalledWith(42);
    expect(courseService.getCatalogo).toHaveBeenCalledOnce();
  });

  it('does not load global student data when the session has no idAlumno', async () => {
    const { component, courseService, enrollmentService } = await setup('ALUMNO', { idAlumno: null });

    expect(component.errorMessage).toContain('No se pudo identificar tu perfil de alumno');
    expect(enrollmentService.getMatriculasByAlumno).not.toHaveBeenCalled();
    expect(courseService.getCatalogo).not.toHaveBeenCalled();
  });
});

describe('AcademicRequests submissions and review', () => {
  it('submits a rectification with only the authenticated student data selected', async () => {
    const { component, academicRequestService } = await setup('ALUMNO');
    component.rectificacionForm.setValue({
      idMatricula: 42,
      idCursoDestino: 7,
      motivo: '  Necesito cambiar de turno  '
    });

    component.onSubmitRectificacion();

    expect(academicRequestService.createSolicitud).toHaveBeenCalledWith({
      tipo: 'RECTIFICACION_CURSO',
      idMatricula: 42,
      idCursoDestino: 7,
      motivo: 'Necesito cambiar de turno'
    });
    expect(component.feedbackMessage).toBe('Solicitud de rectificación enviada correctamente.');
    expect(component.errorMessage).toBe('');
    expect(academicRequestService.getSolicitudes).toHaveBeenCalledTimes(2);
  });

  it('rejects a rectification for a matricula absent from the student data', async () => {
    const { component, academicRequestService } = await setup('ALUMNO');
    component.rectificacionForm.setValue({
      idMatricula: 999,
      idCursoDestino: 7,
      motivo: 'Solicitud inválida'
    });

    component.onSubmitRectificacion();

    expect(academicRequestService.createSolicitud).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('tus matrículas activas');
  });

  it('normalizes schedule times and creates an ADMIN schedule', async () => {
    const { component, academicRequestService } = await setup('ADMIN');
    component.horarioForm.setValue({
      idCurso: 7,
      diaSemana: 'MIERCOLES',
      horaInicio: '18:00',
      horaFin: '20:00',
      aula: '  A-204  '
    });

    component.onSubmitHorario();

    expect(academicRequestService.createHorario).toHaveBeenCalledWith({
      idCurso: 7,
      diaSemana: 'MIERCOLES',
      horaInicio: '18:00:00',
      horaFin: '20:00:00',
      aula: 'A-204'
    });
    expect(component.feedbackMessage).toBe('Horario creado correctamente.');
  });

  it('allows DOCENTE to review only visible pending rectifications', async () => {
    const cambio = makeSolicitud(10, 'CAMBIO_HORARIO');
    const rectificacion = makeSolicitud(11, 'RECTIFICACION_CURSO');
    const { fixture, component, academicRequestService } = await setup('DOCENTE', {
      solicitudes: [cambio, rectificacion]
    });

    expect(component.solicitudesVisibles).toEqual([cambio, rectificacion]);
    expect(component.canReview(cambio)).toBe(false);
    expect(component.canReview(rectificacion)).toBe(true);
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.requests-table tbody tr')).toHaveLength(2);

    component.abrirRevision(rectificacion, 'APROBADA');
    component.revisionForm.setValue({ comentarioRevision: '  Curso destino validado  ' });
    component.onSubmitRevision();

    expect(academicRequestService.revisarSolicitud).toHaveBeenCalledWith(11, {
      decision: 'APROBADA',
      comentarioRevision: 'Curso destino validado'
    });
    expect(component.feedbackMessage).toBe('Solicitud aprobada correctamente.');
  });

  it('does not send a review without a meaningful comment', async () => {
    const solicitud = makeSolicitud(12, 'CAMBIO_HORARIO');
    const { component, academicRequestService } = await setup('ADMIN', { solicitudes: [solicitud] });
    component.abrirRevision(solicitud, 'RECHAZADA');
    component.revisionForm.setValue({ comentarioRevision: '   ' });

    component.onSubmitRevision();

    expect(academicRequestService.revisarSolicitud).not.toHaveBeenCalled();
    expect(component.errorMessage).toBe('Escribe un comentario para completar la revisión.');
  });
});

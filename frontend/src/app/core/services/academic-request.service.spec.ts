import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AcademicRequestService } from './academic-request.service';
import { CourseService } from './course.service';
import {
  HorarioCurso,
  HorarioPayload,
  Solicitud,
  SolicitudPayload
} from '../models/academic-request.model';

const API_URL = 'http://localhost:9090/api';

describe('AcademicRequestService', () => {
  let service: AcademicRequestService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AcademicRequestService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('loads all schedules and schedules filtered by course', () => {
    let all: HorarioCurso[] | undefined;
    let byCourse: HorarioCurso[] | undefined;

    service.getHorarios().subscribe(data => (all = data));
    const allRequest = httpTesting.expectOne(`${API_URL}/horarios`);
    expect(allRequest.request.method).toBe('GET');
    allRequest.flush([]);

    service.getHorariosByCurso(7).subscribe(data => (byCourse = data));
    const courseRequest = httpTesting.expectOne(`${API_URL}/horarios/curso/7`);
    expect(courseRequest.request.method).toBe('GET');
    courseRequest.flush([]);

    expect(all).toEqual([]);
    expect(byCourse).toEqual([]);
  });

  it('creates a schedule with the exact ADMIN payload', () => {
    const payload: HorarioPayload = {
      idCurso: 7,
      diaSemana: 'LUNES',
      horaInicio: '18:00:00',
      horaFin: '20:00:00',
      aula: 'A-204'
    };
    let created: HorarioCurso | undefined;

    service.createHorario(payload).subscribe(data => (created = data));

    const request = httpTesting.expectOne(`${API_URL}/horarios`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({
      idHorario: 11,
      diaSemana: payload.diaSemana,
      horaInicio: payload.horaInicio,
      horaFin: payload.horaFin,
      aula: payload.aula,
      estado: true,
      curso: {} as HorarioCurso['curso']
    });
    expect(created?.idHorario).toBe(11);
  });

  it('updates and deletes a schedule using its id', () => {
    const payload: HorarioPayload = {
      idCurso: 8,
      diaSemana: 'VIERNES',
      horaInicio: '09:00:00',
      horaFin: '11:00:00',
      aula: 'B-10'
    };

    service.updateHorario(11, payload).subscribe();
    const updateRequest = httpTesting.expectOne(`${API_URL}/horarios/11`);
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual(payload);
    updateRequest.flush({});

    let deleted = false;
    service.deleteHorario(11).subscribe(() => (deleted = true));
    const deleteRequest = httpTesting.expectOne(`${API_URL}/horarios/11`);
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null);
    expect(deleted).toBe(true);
  });

  it('loads academic requests', () => {
    let requests: Solicitud[] | undefined;

    service.getSolicitudes().subscribe(data => (requests = data));

    const request = httpTesting.expectOne(`${API_URL}/solicitudes`);
    expect(request.request.method).toBe('GET');
    request.flush([{ idSolicitud: 4 } as Solicitud]);
    expect(requests?.[0].idSolicitud).toBe(4);
  });

  it('submits a rectification without adding unsupported fields', () => {
    const payload: SolicitudPayload = {
      tipo: 'RECTIFICACION_CURSO',
      idMatricula: 42,
      idCursoDestino: 9,
      motivo: 'Cambio de disponibilidad laboral'
    };
    let created: Solicitud | undefined;

    service.createSolicitud(payload).subscribe(data => (created = data));

    const request = httpTesting.expectOne(`${API_URL}/solicitudes`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    expect(Object.keys(request.request.body as object)).toEqual([
      'tipo',
      'idMatricula',
      'idCursoDestino',
      'motivo'
    ]);
    request.flush({ idSolicitud: 5, ...payload } as Solicitud);
    expect(created?.idSolicitud).toBe(5);
  });

  it('submits an approval or rejection comment to the review endpoint', () => {
    const payload = { decision: 'RECHAZADA' as const, comentarioRevision: 'Horario no disponible' };
    let reviewed: Solicitud | undefined;

    service.revisarSolicitud(5, payload).subscribe(data => (reviewed = data));

    const request = httpTesting.expectOne(`${API_URL}/solicitudes/5/revision`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(payload);
    request.flush({ idSolicitud: 5, estado: 'RECHAZADA' } as Solicitud);
    expect(reviewed?.estado).toBe('RECHAZADA');
  });

  it('loads the active course catalog through CourseService', () => {
    const courseService = TestBed.inject(CourseService);
    let received = false;

    courseService.getCatalogo().subscribe(() => (received = true));

    const request = httpTesting.expectOne(`${API_URL}/courses/catalogo`);
    expect(request.request.method).toBe('GET');
    request.flush([]);
    expect(received).toBe(true);
  });
});

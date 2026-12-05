import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AcademicOffer } from './academic-offer';
import { AcademicRequestService } from '../../core/services/academic-request.service';
import { OfertaAcademica, Solicitud } from '../../core/models/academic-request.model';

const oferta: OfertaAcademica = {
  limiteMatriculas: 5,
  periodoActual: '2026-II',
  periodos: ['2026-II'],
  matriculasActivas: 4,
  secciones: [
    {
      idSeccion: 1,
      nombreSeccion: '5to Ciclo - Turno Noche A',
      periodoAcademico: '2026-II',
      capacidadMaxima: 35,
      matriculados: 33,
      cuposDisponibles: 2,
      estado: true,
      yaMatriculado: false,
      solicitudPendiente: false,
      matriculasActivasPeriodo: 4,
      cursos: [
        {
          idCurso: 7,
          nombre: 'Desarrollo de Interfaces 3',
          descripcion: 'SPA con Angular',
          docentes: [{ idDocente: 2, nombre: 'María Quispe' }],
          horarios: [
            { idHorario: 1, diaSemana: 'LUNES', horaInicio: '18:00:00', horaFin: '20:00:00', aula: 'A101' }
          ]
        }
      ]
    },
    {
      idSeccion: 2,
      nombreSeccion: '4to Ciclo - Turno Noche B',
      periodoAcademico: '2026-II',
      capacidadMaxima: 30,
      matriculados: 30,
      cuposDisponibles: 0,
      estado: true,
      yaMatriculado: false,
      solicitudPendiente: false,
      matriculasActivasPeriodo: 4,
      cursos: [
        {
          idCurso: 8,
          nombre: 'Base de Datos Avanzadas',
          descripcion: 'MySQL',
          docentes: [],
          horarios: []
        }
      ]
    }
  ]
};

interface OfferServiceMock {
  getOfertaAcademica: ReturnType<typeof vi.fn>;
  getSolicitudes: ReturnType<typeof vi.fn>;
  createSolicitud: ReturnType<typeof vi.fn>;
}

async function setup(solicitudes: Solicitud[] = []): Promise<{
  fixture: ComponentFixture<AcademicOffer>;
  component: AcademicOffer;
  service: OfferServiceMock;
}> {
  const service: OfferServiceMock = {
    getOfertaAcademica: vi.fn().mockImplementation(() => of(structuredClone(oferta))),
    getSolicitudes: vi.fn().mockReturnValue(of(solicitudes)),
    createSolicitud: vi.fn().mockReturnValue(of({} as Solicitud))
  };

  await TestBed.configureTestingModule({
    imports: [AcademicOffer],
    providers: [
      FormBuilder,
      { provide: AcademicRequestService, useValue: service }
    ]
  }).compileComponents();

  const fixture = TestBed.createComponent(AcademicOffer);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, service };
}

describe('AcademicOffer', () => {
  it('renders the period, capacity, teachers and schedules of each section', async () => {
    const { fixture } = await setup();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('5to Ciclo - Turno Noche A');
    expect(element.textContent).toContain('María Quispe');
    expect(element.textContent).toContain('Lun 18:00-20:00 · A101');
    expect(element.textContent).toContain('2 cupos');
    expect(element.textContent).toContain('4 de 5 matrículas activas');
  });

  it('blocks the request when the section has no capacity or the limit is reached', async () => {
    const { component } = await setup();

    expect(component.puedeSolicitar(component.secciones[0])).toBe(true);
    expect(component.puedeSolicitar(component.secciones[1])).toBe(false);
    expect(component.motivoNoDisponible(component.secciones[1])).toBe('Sin cupos disponibles');

    component.seleccionarPeriodo('2026-II');
    component.secciones[0].matriculasActivasPeriodo = 5;
    expect(component.puedeSolicitar(component.secciones[0])).toBe(false);
    expect(component.motivoNoDisponible(component.secciones[0])).toBe('Límite de 5 alcanzado');
  });

  it('sends a MATRICULA request with the selected section and trimmed reason', async () => {
    const { component, service } = await setup();
    const seccion = component.secciones[0];

    component.abrirSolicitud(seccion);
    component.motivoForm.setValue({ motivo: '  Quiero llevar este curso  ' });
    component.confirmarSolicitud();

    expect(service.createSolicitud).toHaveBeenCalledWith({
      tipo: 'MATRICULA',
      idSeccion: 1,
      motivo: 'Quiero llevar este curso'
    });
    expect(component.feedbackMessage).toContain('Solicitud enviada');
    expect(component.seleccion).toBeNull();
    expect(service.getOfertaAcademica).toHaveBeenCalledTimes(2);
  });

  it('shows the student own matricula requests with their review state', async () => {
    const solicitud: Solicitud = {
      idSolicitud: 5,
      tipo: 'MATRICULA',
      estado: 'APROBADA',
      motivo: 'Matrícula regular',
      comentarioRevision: 'Aprobado por el docente',
      diaSemana: null,
      horaInicio: null,
      horaFin: null,
      aula: null,
      fechaCreacion: '2026-12-01T10:00:00',
      fechaRevision: '2026-12-02T09:00:00',
      seccion: {
        idSeccion: 1,
        nombreSeccion: '5to Ciclo - Turno Noche A',
        periodoAcademico: '2026-II',
        capacidadMaxima: 35,
        estado: true
      }
    };
    const { fixture } = await setup([solicitud]);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Mis solicitudes de matrícula');
    expect(element.textContent).toContain('Aprobado por el docente');
    expect(element.textContent).toContain('Aprobada');
  });
});

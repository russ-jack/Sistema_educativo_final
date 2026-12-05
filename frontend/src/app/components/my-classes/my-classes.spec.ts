import { TestBed, ComponentFixture } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MyClasses } from './my-classes';
import { AcademicRequestService } from '../../core/services/academic-request.service';
import { MiClaseResponse, Solicitud } from '../../core/models/academic-request.model';

const miClase: MiClaseResponse = {
  docente: 'María Quispe',
  totalClases: 1,
  totalAlumnos: 2,
  totalPendientes: 1,
  clases: [
    {
      idSeccion: 1,
      nombreSeccion: '5to Ciclo - Turno Noche A',
      periodoAcademico: '2026-II',
      capacidadMaxima: 35,
      matriculados: 2,
      cursos: [
        {
          idCurso: 7,
          nombre: 'Desarrollo de Interfaces 3',
          descripcion: 'SPA con Angular',
          horarios: [
            { idHorario: 1, diaSemana: 'LUNES', horaInicio: '18:00:00', horaFin: '20:00:00', aula: 'A101' }
          ]
        }
      ],
      alumnos: [
        {
          idAlumno: 10,
          idMatricula: 1,
          nombre: 'Russ',
          apellido: 'Tapia',
          dni: '22222222',
          email: 'rtapia@idat.edu.pe',
          fechaMatricula: '2026-11-20'
        },
        {
          idAlumno: 11,
          idMatricula: 2,
          nombre: 'María',
          apellido: 'Quispe',
          dni: '74859612',
          email: 'mquispe@idat.edu.pe',
          fechaMatricula: '2026-11-21'
        }
      ],
      solicitudesPendientes: [
        {
          idSolicitud: 15,
          tipo: 'MATRICULA',
          estado: 'PENDIENTE',
          motivo: 'Deseo matricularme en esta sección',
          fechaCreacion: '2026-12-03T10:00:00',
          idSeccion: 1,
          solicitante: {
            idUsuario: 12,
            nombre: 'Luis',
            apellido: 'Prueba',
            dni: '33333333',
            email: 'ldemo@idat.edu.pe'
          }
        }
      ]
    }
  ]
};

interface MiClaseServiceMock {
  getMiClase: ReturnType<typeof vi.fn>;
  revisarSolicitud: ReturnType<typeof vi.fn>;
}

async function setup(): Promise<{
  fixture: ComponentFixture<MyClasses>;
  component: MyClasses;
  service: MiClaseServiceMock;
}> {
  const service: MiClaseServiceMock = {
    getMiClase: vi.fn().mockReturnValue(of(miClase)),
    revisarSolicitud: vi.fn().mockReturnValue(of({} as Solicitud))
  };

  await TestBed.configureTestingModule({
    imports: [MyClasses],
    providers: [
      FormBuilder,
      { provide: AcademicRequestService, useValue: service }
    ]
  }).compileComponents();

  const fixture = TestBed.createComponent(MyClasses);
  fixture.detectChanges();
  return { fixture, component: fixture.componentInstance, service };
}

describe('MyClasses', () => {
  it('renders the roster and the pending matricula requests of the section', async () => {
    const { fixture } = await setup();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('5to Ciclo - Turno Noche A');
    expect(element.textContent).toContain('Russ Tapia');
    expect(element.textContent).toContain('Luis Prueba');
    expect(element.textContent).toContain('Deseo matricularme en esta sección');
    expect(element.querySelectorAll('.roster tbody tr')).toHaveLength(2);
    expect(element.querySelectorAll('.request-item')).toHaveLength(1);
  });

  it('approves a request with the teacher review comment', async () => {
    const { component, service } = await setup();
    const clase = component.data!.clases[0];
    const solicitud = clase.solicitudesPendientes[0];

    component.abrirRevision(clase, solicitud, 'APROBADA');
    component.revisionForm.setValue({ comentarioRevision: '  Documentación validada  ' });
    component.confirmarRevision();

    expect(service.revisarSolicitud).toHaveBeenCalledWith(15, {
      decision: 'APROBADA',
      comentarioRevision: 'Documentación validada'
    });
    expect(component.feedbackMessage).toContain('Matrícula aprobada');
    expect(service.getMiClase).toHaveBeenCalledTimes(2);
  });

  it('rejects a request and informs that the student will see the comment', async () => {
    const { component, service } = await setup();
    const clase = component.data!.clases[0];
    const solicitud = clase.solicitudesPendientes[0];

    component.abrirRevision(clase, solicitud, 'RECHAZADA');
    component.revisionForm.setValue({ comentarioRevision: 'Sección sin cupos' });
    component.confirmarRevision();

    expect(service.revisarSolicitud).toHaveBeenCalledWith(15, {
      decision: 'RECHAZADA',
      comentarioRevision: 'Sección sin cupos'
    });
    expect(component.feedbackMessage).toContain('Solicitud rechazada');
  });

  it('does not send a review without a comment', async () => {
    const { component, service } = await setup();
    const clase = component.data!.clases[0];

    component.abrirRevision(clase, clase.solicitudesPendientes[0], 'APROBADA');
    component.revisionForm.setValue({ comentarioRevision: '   ' });
    component.confirmarRevision();

    expect(service.revisarSolicitud).not.toHaveBeenCalled();
  });
});

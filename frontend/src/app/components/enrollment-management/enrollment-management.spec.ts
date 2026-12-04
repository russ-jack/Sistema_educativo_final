import { ChangeDetectorRef } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EnrollmentManagement } from './enrollment-management';
import { EnrollmentService } from '../../core/services/enrollment.service';
import { CourseService } from '../../core/services/course.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { Course } from '../../core/models/course.model';
import { Matricula, MatriculaResponse, NotaCurso, PromedioResponse } from '../../core/models/enrollment.model';
import { RolNombre } from '../../core/models/auth.model';

function setup(role: RolNombre, idAlumno: number | null) {
  const promedio: PromedioResponse = {
    idCurso: 7,
    idAlumno: 42,
    cantidadEvaluaciones: 1,
    promedioPonderado: 18,
    notas: []
  };
  const enrollmentService = {
    getNotasByAlumno: vi.fn().mockReturnValue(of([])),
    getMatriculasByAlumno: vi.fn().mockReturnValue(of([])),
    getNotas: vi.fn().mockReturnValue(of([])),
    getMatriculas: vi.fn().mockReturnValue(of([])),
    getPromedio: vi.fn().mockReturnValue(of(promedio)),
    createMatricula: vi.fn()
  };
  const courseService = {
    getAll: vi.fn().mockReturnValue(of([])),
    getSecciones: vi.fn().mockReturnValue(of([]))
  };
  const userService = { getAlumnos: vi.fn().mockReturnValue(of([])) };
  const authService = {
    getUserRole: vi.fn().mockReturnValue(role),
    getIdAlumno: vi.fn().mockReturnValue(idAlumno)
  };
  const cdr = { detectChanges: vi.fn() } as unknown as ChangeDetectorRef;

  const component = new EnrollmentManagement(
    new FormBuilder(),
    enrollmentService as unknown as EnrollmentService,
    courseService as unknown as CourseService,
    userService as unknown as UserService,
    authService as unknown as AuthService,
    cdr
  );

  return { component, enrollmentService, courseService, userService };
}

describe('EnrollmentManagement student data isolation', () => {
  it('stops without loading global or per-student data when ALUMNO has no idAlumno', () => {
    const { component, enrollmentService, courseService, userService } = setup('ALUMNO', null);

    component.ngOnInit();

    expect(component.errorMessage).toContain('No se pudo identificar tu perfil de alumno');
    expect(enrollmentService.getNotasByAlumno).not.toHaveBeenCalled();
    expect(enrollmentService.getMatriculasByAlumno).not.toHaveBeenCalled();
    expect(enrollmentService.getNotas).not.toHaveBeenCalled();
    expect(enrollmentService.getMatriculas).not.toHaveBeenCalled();
    expect(courseService.getAll).not.toHaveBeenCalled();
    expect(userService.getAlumnos).not.toHaveBeenCalled();
  });

  it('consults an own-course average using only the authenticated student id', () => {
    const { component, enrollmentService } = setup('ALUMNO', 42);
    const course: Course = {
      idCurso: 7,
      nombre: 'Matemática',
      descripcion: 'Curso propio',
      estado: true,
      seccion: {
        idSeccion: 1,
        nombreSeccion: 'A',
        periodoAcademico: '2026-I',
        capacidadMaxima: 30,
        estado: true
      }
    };
    enrollmentService.getNotasByAlumno.mockReturnValue(of([{ curso: course } as NotaCurso]));

    component.ngOnInit();
    component.notaForm.patchValue({ idAlumno: 999 });
    component.selectedCursoPromedio = 7;
    component.onConsultarPromedio();

    expect(component.cursos).toEqual([course]);
    expect(enrollmentService.getPromedio).toHaveBeenCalledWith(7, 42);
    expect(component.promedioInfo?.promedioPonderado).toBe(18);
    expect(enrollmentService.getNotas).not.toHaveBeenCalled();
    expect(enrollmentService.getMatriculas).not.toHaveBeenCalled();
  });

  it('rejects an average request for a course absent from the student grades', () => {
    const { component, enrollmentService } = setup('ALUMNO', 42);

    component.ngOnInit();
    component.selectedCursoPromedio = 99;
    component.onConsultarPromedio();

    expect(enrollmentService.getPromedio).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('tus propios cursos');
  });
});

describe('EnrollmentManagement matricula response', () => {
  it('shows the backend warning when the fifth active enrollment is created', () => {
    const { component, enrollmentService } = setup('ADMIN', null);
    const response: MatriculaResponse = {
      matricula: { idMatricula: 5 } as Matricula,
      advertencia: 'El alumno llegó a 5 matrículas activas en este periodo.'
    };
    enrollmentService.createMatricula.mockReturnValue(of(response));
    component.ngOnInit();
    component.selectedAlumnoMatricula = 42;
    component.selectedSeccionMatricula = 3;

    component.onCreateMatricula();

    expect(enrollmentService.createMatricula).toHaveBeenCalledWith(42, 3);
    expect(component.warningMessage).toBe(response.advertencia);
    expect(component.feedbackMessage).toBe('');
    expect(component.errorMessage).toBe('');
  });

  it('shows the normal success message when there is no enrollment warning', () => {
    const { component, enrollmentService } = setup('ADMIN', null);
    enrollmentService.createMatricula.mockReturnValue(of({
      matricula: { idMatricula: 4 } as Matricula,
      advertencia: null
    }));
    component.ngOnInit();
    component.selectedAlumnoMatricula = 42;
    component.selectedSeccionMatricula = 3;

    component.onCreateMatricula();

    expect(component.feedbackMessage).toBe('Alumno matriculado en la sección.');
    expect(component.warningMessage).toBe('');
    expect(component.errorMessage).toBe('');
  });

  it('keeps sixth-enrollment failures in the standard error channel', () => {
    const { component, enrollmentService } = setup('ADMIN', null);
    enrollmentService.createMatricula.mockReturnValue(
      throwError(() => new Error('No se permite una sexta matrícula activa.'))
    );
    component.ngOnInit();
    component.selectedAlumnoMatricula = 42;
    component.selectedSeccionMatricula = 3;

    component.onCreateMatricula();

    expect(component.errorMessage).toBe('No se permite una sexta matrícula activa.');
    expect(component.feedbackMessage).toBe('');
    expect(component.warningMessage).toBe('');
  });
});

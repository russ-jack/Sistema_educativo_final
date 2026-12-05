import { Component, OnInit, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { EnrollmentService } from '../../core/services/enrollment.service';
import { CourseService } from '../../core/services/course.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { Matricula, MatriculaResponse, NotaCurso, PromedioResponse } from '../../core/models/enrollment.model';
import { Course, Seccion } from '../../core/models/course.model';
import { Alumno } from '../../core/models/user.model';
import { HasRoleDirective } from '../../shared/directives/has-role.directive';

@Component({
  selector: 'app-enrollment-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, HasRoleDirective],
  templateUrl: './enrollment-management.html',
  styleUrls: ['./enrollment-management.css']
})
export class EnrollmentManagement implements OnInit {
  @ViewChild('formCard') formCard?: ElementRef<HTMLElement>;

  notaForm!: FormGroup;
  notas: NotaCurso[] = [];
  matriculas: Matricula[] = [];
  cursos: Course[] = [];
  secciones: Seccion[] = [];
  alumnos: Alumno[] = [];

  selectedAlumnoMatricula: number | null = null;
  selectedSeccionMatricula: number | null = null;

  promedioInfo: PromedioResponse | null = null;
  selectedCursoPromedio: number | null = null;
  promedioLoading = false;
  editingNotaId: number | null = null;
  feedbackMessage: string = '';
  warningMessage: string = '';
  errorMessage: string = '';

  constructor(
    private fb: FormBuilder,
    private enrollmentService: EnrollmentService,
    private courseService: CourseService,
    private userService: UserService,
    public authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadData();
  }

  private initForm(): void {
    this.notaForm = this.fb.group({
      idCurso: [null, [Validators.required]],
      idAlumno: [null, [Validators.required]],
      nombreEvaluacion: ['', [Validators.required]],
      calificacion: [null, [Validators.required, Validators.min(0), Validators.max(20)]],
      ponderacion: [30, [Validators.required, Validators.min(1), Validators.max(100)]]
    });
  }

  loadData(): void {
    const rol = this.authService.getUserRole();
    this.errorMessage = '';

    if (rol === 'ALUMNO') {
      const idAlumno = this.authService.getIdAlumno();
      if (!idAlumno) {
        this.errorMessage = 'No se pudo identificar tu perfil de alumno. Vuelve a iniciar sesión o contacta al administrador.';
        this.notas = [];
        this.matriculas = [];
        this.cursos = [];
        this.promedioInfo = null;
        return;
      }

      this.enrollmentService.getNotasByAlumno(idAlumno).subscribe({
        next: (data: NotaCurso[]) => {
          this.notas = data;
          this.updateCursosAlumno(data);
          this.cdr.detectChanges();
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
      });
      this.enrollmentService.getMatriculasByAlumno(idAlumno).subscribe({
        next: (data: Matricula[]) => {
          this.matriculas = data;
          this.cdr.detectChanges();
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
      });
      return;
    }

    if (rol !== 'ADMIN' && rol !== 'DOCENTE') {
      this.errorMessage = 'Tu sesión no tiene un rol válido para consultar matrículas y notas.';
      return;
    }

    // ADMIN / DOCENTE
    this.enrollmentService.getNotas().subscribe({
      next: (data: NotaCurso[]) => {
        this.notas = data;
        this.cdr.detectChanges();
      }
    });
    this.enrollmentService.getMatriculas().subscribe({
      next: (data: Matricula[]) => {
        this.matriculas = data;
        this.cdr.detectChanges();
      }
    });
    this.courseService.getAll().subscribe({
      next: (data: Course[]) => {
        this.cursos = data;
        this.cdr.detectChanges();
      }
    });
    this.courseService.getSecciones().subscribe({
      next: (data: Seccion[]) => {
        this.secciones = data;
        this.cdr.detectChanges();
      }
    });
    this.userService.getAlumnos().subscribe({
      next: (data: Alumno[]) => {
        this.alumnos = data;
        this.cdr.detectChanges();
      }
    });
  }

  private updateCursosAlumno(notas: NotaCurso[]): void {
    const cursosPorId = new Map<number, Course>();
    notas.forEach(nota => {
      const curso = nota.curso;
      if (curso?.idCurso !== undefined) {
        cursosPorId.set(curso.idCurso, curso);
      }
    });

    this.cursos = Array.from(cursosPorId.values());
    if (
      this.selectedCursoPromedio !== null &&
      !this.cursos.some(curso => curso.idCurso === this.selectedCursoPromedio)
    ) {
      this.selectedCursoPromedio = null;
      this.promedioInfo = null;
    }
  }

  onConsultarPromedio(): void {
    const esAlumno = this.authService.getUserRole() === 'ALUMNO';
    const rawIdCurso = esAlumno
      ? this.selectedCursoPromedio
      : this.notaForm.get('idCurso')?.value;
    const idCurso = Number(rawIdCurso);
    const idAlumno = esAlumno
      ? this.authService.getIdAlumno()
      : Number(this.notaForm.get('idAlumno')?.value);

    this.promedioInfo = null;

    if (esAlumno && !idAlumno) {
      this.errorMessage = 'No se pudo identificar tu perfil de alumno para consultar el promedio.';
      return;
    }

    if (!Number.isInteger(idCurso) || idCurso <= 0 || !idAlumno) return;

    if (esAlumno && !this.cursos.some(curso => curso.idCurso === idCurso)) {
      this.errorMessage = 'Solo puedes consultar el promedio de tus propios cursos con calificaciones.';
      return;
    }

    this.errorMessage = '';
    this.promedioLoading = true;
    this.enrollmentService.getPromedio(idCurso, idAlumno).subscribe({
      next: (res: PromedioResponse) => {
        this.promedioInfo = res;
        this.promedioLoading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.promedioLoading = false;
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
    });
  }

  onSubmitNota(): void {
    if (this.notaForm.invalid) {
      this.notaForm.markAllAsTouched();
      return;
    }

    const raw = this.notaForm.value;
    this.feedbackMessage = '';
    this.errorMessage = '';

    if (this.editingNotaId) {
      this.enrollmentService
        .updateNota(this.editingNotaId, {
          nombreEvaluacion: raw.nombreEvaluacion,
          calificacion: Number(raw.calificacion),
          ponderacion: Number(raw.ponderacion)
        })
        .subscribe({
          next: () => {
            this.feedbackMessage = 'Nota actualizada correctamente.';
            this.editingNotaId = null;
            this.loadData();
            this.onConsultarPromedio();
          },
          error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
        });
    } else {
      this.enrollmentService
        .createNota({
          idCurso: Number(raw.idCurso),
          idAlumno: Number(raw.idAlumno),
          nombreEvaluacion: raw.nombreEvaluacion,
          calificacion: Number(raw.calificacion),
          ponderacion: Number(raw.ponderacion)
        })
        .subscribe({
          next: () => {
            this.feedbackMessage = 'Nota registrada correctamente.';
            this.notaForm.patchValue({ nombreEvaluacion: '', calificacion: null });
            this.loadData();
            this.onConsultarPromedio();
          },
          error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
        });
    }
  }

  onEditNota(n: NotaCurso): void {
    this.editingNotaId = n.idNota!;
    this.notaForm.patchValue({
      idCurso: n.curso.idCurso,
      idAlumno: n.alumno.idAlumno,
      nombreEvaluacion: n.nombreEvaluacion,
      calificacion: n.calificacion,
      ponderacion: n.ponderacion
    });
    this.focusForm();
  }

  private focusForm(): void {
    setTimeout(() => {
      const element = this.formCard?.nativeElement;
      if (!element) return;
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      element.classList.remove('editing-highlight');
      void element.offsetWidth;
      element.classList.add('editing-highlight');
      setTimeout(() => element.classList.remove('editing-highlight'), 1800);
    });
  }

  onDeleteNota(id: number): void {
    if (confirm('¿Eliminar esta nota?')) {
      this.enrollmentService.deleteNota(id).subscribe({
        next: () => {
          this.feedbackMessage = 'Nota eliminada.';
          this.loadData();
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
      });
    }
  }

  onCreateMatricula(): void {
    if (!this.selectedAlumnoMatricula || !this.selectedSeccionMatricula) return;
    this.feedbackMessage = '';
    this.warningMessage = '';
    this.errorMessage = '';

    this.enrollmentService.createMatricula(this.selectedAlumnoMatricula, this.selectedSeccionMatricula).subscribe({
      next: (response: MatriculaResponse) => {
        if (response.advertencia) {
          this.warningMessage = response.advertencia;
        } else {
          this.feedbackMessage = 'Alumno matriculado en la sección.';
        }
        this.loadData();
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
    });
  }

  onDeleteMatricula(id: number): void {
    if (confirm('¿Anular esta matrícula?')) {
      this.enrollmentService.deleteMatricula(id).subscribe({
        next: () => {
          this.feedbackMessage = 'Matrícula anulada.';
          this.loadData();
        },
        error: (err: Error) => {
          this.errorMessage = err.message;
          this.cdr.detectChanges();
        }
      });
    }
  }
}

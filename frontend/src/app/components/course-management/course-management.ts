import { Component, OnInit, ChangeDetectorRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CourseService } from '../../core/services/course.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';
import { Course, Seccion } from '../../core/models/course.model';
import { Docente } from '../../core/models/user.model';
import { AsignacionCurso } from '../../core/models/enrollment.model';
import { CourseFilterPipe } from '../../shared/pipes/course-filter.pipe';
import { HasRoleDirective } from '../../shared/directives/has-role.directive';

@Component({
  selector: 'app-course-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, RouterLink, CourseFilterPipe, HasRoleDirective],
  templateUrl: './course-management.html',
  styleUrls: ['./course-management.css']
})
export class CourseManagement implements OnInit {
  @ViewChild('formCard') formCard?: ElementRef<HTMLElement>;

  courseForm!: FormGroup;
  courses: Course[] = [];
  secciones: Seccion[] = [];
  docentes: Docente[] = [];
  asignaciones: AsignacionCurso[] = [];
  selectedDocenteId: number | null = null;
  selectedCursoId: number | null = null;

  editingCourseId: number | null = null;
  searchTerm: string = '';
  feedbackMessage: string = '';
  errorMessage: string = '';

  constructor(
    private fb: FormBuilder,
    private courseService: CourseService,
    private userService: UserService,
    public authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadCourses();
    this.loadSecciones();
    if (this.authService.hasRole(['ADMIN', 'DOCENTE'])) {
      this.loadAsignaciones();
      this.loadDocentes();
    }
  }

  private initForm(): void {
    this.courseForm = this.fb.group({
      idSeccion: [null, [Validators.required]],
      nombre: ['', [Validators.required, Validators.maxLength(150)]],
      descripcion: [''],
      estado: [true, [Validators.required]]
    });
  }

  loadCourses(): void {
    this.courseService.getAll().subscribe({
      next: (data: Course[]) => {
        this.courses = data;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
    });
  }

  loadSecciones(): void {
    this.courseService.getSecciones().subscribe({
      next: (data: Seccion[]) => {
        this.secciones = data;
        if (data.length > 0 && !this.courseForm.get('idSeccion')?.value) {
          this.courseForm.patchValue({ idSeccion: data[0].idSeccion });
        }
        this.cdr.detectChanges();
      }
    });
  }

  loadDocentes(): void {
    this.userService.getDocentes().subscribe({
      next: (data: Docente[]) => {
        this.docentes = data;
        this.cdr.detectChanges();
      }
    });
  }

  loadAsignaciones(): void {
    this.courseService.getAsignaciones().subscribe({
      next: (data: AsignacionCurso[]) => {
        this.asignaciones = data;
        this.cdr.detectChanges();
      }
    });
  }

  onSubmit(): void {
    if (this.courseForm.invalid) {
      this.courseForm.markAllAsTouched();
      return;
    }

    const raw = this.courseForm.value;
    const payload = {
      idSeccion: Number(raw.idSeccion),
      nombre: raw.nombre,
      descripcion: raw.descripcion ?? '',
      estado: Boolean(raw.estado)
    };

    this.feedbackMessage = '';
    this.errorMessage = '';

    if (this.editingCourseId) {
      this.courseService.update(this.editingCourseId, payload).subscribe({
        next: () => {
          this.feedbackMessage = 'Curso actualizado correctamente.';
          this.resetForm();
          this.loadCourses();
        },
        error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
      });
    } else {
      this.courseService.create(payload).subscribe({
        next: () => {
          this.feedbackMessage = 'Curso creado correctamente.';
          this.resetForm();
          this.loadCourses();
        },
        error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
      });
    }
  }

  onAssignDocente(): void {
    if (!this.selectedDocenteId || !this.selectedCursoId) return;
    this.feedbackMessage = '';
    this.errorMessage = '';

    this.courseService.assignDocente(this.selectedDocenteId, this.selectedCursoId).subscribe({
      next: () => {
        this.feedbackMessage = 'Docente asignado al curso correctamente.';
        this.loadAsignaciones();
      },
      error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
    });
  }

  onEdit(course: Course): void {
    this.editingCourseId = course.idCurso!;
    this.courseForm.patchValue({
      idSeccion: course.seccion?.idSeccion ?? null,
      nombre: course.nombre,
      descripcion: course.descripcion,
      estado: course.estado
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

  onDelete(id: number): void {
    if (confirm('¿Está seguro de eliminar este curso?')) {
      this.courseService.delete(id).subscribe({
        next: () => {
          this.feedbackMessage = 'Curso eliminado.';
          this.loadCourses();
        },
        error: (err: Error) => {
        this.errorMessage = err.message;
        this.cdr.detectChanges();
      }
      });
    }
  }

  resetForm(): void {
    this.editingCourseId = null;
    this.courseForm.reset({
      idSeccion: this.secciones[0]?.idSeccion ?? null,
      estado: true
    });
  }
}

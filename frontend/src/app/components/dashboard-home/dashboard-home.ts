import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ReportService } from '../../core/services/report.service';
import { CourseService } from '../../core/services/course.service';
import { EnrollmentService } from '../../core/services/enrollment.service';
import { RoleLabelPipe } from '../../shared/pipes/role-label.pipe';
import { HasRoleDirective } from '../../shared/directives/has-role.directive';
import { ReportSummary } from '../../core/models/report.model';
import { AsignacionCurso, Matricula, NotaCurso } from '../../core/models/enrollment.model';

@Component({
  selector: 'app-dashboard-home',
  standalone: true,
  imports: [CommonModule, RouterLink, RoleLabelPipe, HasRoleDirective],
  templateUrl: './dashboard-home.html',
  styleUrls: ['./dashboard-home.css']
})
export class DashboardHome implements OnInit {
  summary: ReportSummary | null = null;
  myAsignaciones: AsignacionCurso[] = [];
  myMatriculas: Matricula[] = [];
  myNotas: NotaCurso[] = [];

  constructor(
    public authService: AuthService,
    private reportService: ReportService,
    private courseService: CourseService,
    private enrollmentService: EnrollmentService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const rol = this.authService.getUserRole();
    const idDocente = this.authService.getIdDocente();
    const idAlumno = this.authService.getIdAlumno();

    if (rol === 'ADMIN' || rol === 'DOCENTE') {
      this.reportService.getSummary().subscribe({
        next: (data: ReportSummary) => {
          this.summary = data;
          this.cdr.detectChanges();
        }
      });
    }

    if (rol === 'DOCENTE' && idDocente) {
      this.courseService.getAsignacionesByDocente(idDocente).subscribe({
        next: (data: AsignacionCurso[]) => {
          this.myAsignaciones = data;
          this.cdr.detectChanges();
        }
      });
    }

    if (rol === 'ALUMNO' && idAlumno) {
      this.enrollmentService.getMatriculasByAlumno(idAlumno).subscribe({
        next: (data: Matricula[]) => {
          this.myMatriculas = data;
          this.cdr.detectChanges();
        }
      });
      this.enrollmentService.getNotasByAlumno(idAlumno).subscribe({
        next: (data: NotaCurso[]) => {
          this.myNotas = data;
          this.cdr.detectChanges();
        }
      });
    }
  }
}

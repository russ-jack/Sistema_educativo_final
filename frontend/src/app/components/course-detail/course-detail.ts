import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CourseService } from '../../core/services/course.service';
import { Course } from '../../core/models/course.model';

@Component({
  selector: 'app-course-detail',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './course-detail.html',
  styleUrls: ['./course-detail.css']
})
export class CourseDetail implements OnInit {
  course: Course | null = null;
  loading = true;
  errorMessage = '';

  constructor(
    private route: ActivatedRoute,
    private courseService: CourseService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const rawId = this.route.snapshot.paramMap.get('id');
    const id = Number(rawId);

    if (!rawId || !Number.isInteger(id) || id <= 0) {
      this.loading = false;
      this.errorMessage = 'El identificador del curso no es válido.';
      return;
    }

    this.courseService.getById(id).subscribe({
      next: (course: Course) => {
        this.course = course;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: Error) => {
        this.loading = false;
        this.errorMessage = `No se pudo cargar el curso. ${err.message}`;
        this.cdr.detectChanges();
      }
    });
  }
}

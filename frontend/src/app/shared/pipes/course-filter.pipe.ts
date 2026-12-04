import { Pipe, PipeTransform } from '@angular/core';
import { Course } from '../../core/models/course.model';

@Pipe({
  name: 'courseFilter',
  standalone: true
})
export class CourseFilterPipe implements PipeTransform {
  transform(courses: Course[], searchTerm: string): Course[] {
    if (!courses) return [];
    if (!searchTerm || !searchTerm.trim()) return courses;

    const term = searchTerm.toLowerCase().trim();
    return courses.filter(c =>
      c.nombre.toLowerCase().includes(term) ||
      (c.descripcion?.toLowerCase().includes(term) ?? false) ||
      (c.seccion?.nombreSeccion?.toLowerCase().includes(term) ?? false) ||
      (c.seccion?.periodoAcademico?.toLowerCase().includes(term) ?? false)
    );
  }
}

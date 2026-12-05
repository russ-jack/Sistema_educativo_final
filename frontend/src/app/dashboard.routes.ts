import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const dashboardRoutes: Routes = [
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./components/dashboard-layout/dashboard-layout').then(m => m.DashboardLayout),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./components/dashboard-home/dashboard-home').then(m => m.DashboardHome)
      },
      {
        path: 'cursos',
        loadComponent: () =>
          import('./components/course-management/course-management').then(m => m.CourseManagement)
      },
      {
        path: 'cursos/:id',
        loadComponent: () =>
          import('./components/course-detail/course-detail').then(m => m.CourseDetail)
      },
      {
        path: 'oferta',
        canActivate: [roleGuard],
        data: { roles: ['ALUMNO'] },
        loadComponent: () =>
          import('./components/academic-offer/academic-offer').then(m => m.AcademicOffer)
      },
      {
        path: 'mi-clase',
        canActivate: [roleGuard],
        data: { roles: ['DOCENTE'] },
        loadComponent: () =>
          import('./components/my-classes/my-classes').then(m => m.MyClasses)
      },
      {
        path: 'inscripciones',
        loadComponent: () =>
          import('./components/enrollment-management/enrollment-management').then(
            m => m.EnrollmentManagement
          )
      },
      {
        path: 'solicitudes',
        loadComponent: () =>
          import('./components/academic-requests/academic-requests').then(m => m.AcademicRequests)
      },
      {
        path: 'usuarios',
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] },
        loadComponent: () =>
          import('./components/user-management/user-management').then(m => m.UserManagement)
      },
      {
        path: 'reportes',
        canActivate: [roleGuard],
        data: { roles: ['ADMIN', 'DOCENTE'] },
        loadComponent: () => import('./components/reports/reports').then(m => m.Reports)
      }
    ]
  }
];

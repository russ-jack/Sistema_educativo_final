export interface CourseReportItem {
  idCurso: number;
  nombre: string;
  seccion: string;
  periodo: string;
  estado: string;
  capacidadMaxima: number;
  matriculados: number;
}

export interface ReportSummary {
  totalUsuarios: number;
  totalAdmins: number;
  totalDocentes: number;
  totalAlumnos: number;
  totalSecciones: number;
  totalCursos: number;
  cursosActivos: number;
  totalMatriculas: number;
  totalNotas: number;
  cursosDetalle: CourseReportItem[];
}

import { Alumno, Docente } from './user.model';
import { Course, Seccion } from './course.model';

export interface AsignacionCurso {
  idAsignacion?: number;
  docente: Docente;
  curso: Course;
  estado?: boolean;
  fechaAsignacion?: string;
}

export interface Matricula {
  idMatricula?: number;
  alumno: Alumno;
  seccion: Seccion;
  fechaMatricula?: string;
  estado?: boolean;
}

export interface MatriculaResponse {
  matricula: Matricula;
  advertencia: string | null;
}

export interface NotaCurso {
  idNota?: number;
  curso: Course;
  alumno: Alumno;
  nombreEvaluacion: string;
  calificacion: number;
  ponderacion: number;
  fechaRegistro?: string;
}

export interface PromedioResponse {
  idCurso: number;
  idAlumno: number;
  cantidadEvaluaciones: number;
  promedioPonderado: number;
  notas: NotaCurso[];
}

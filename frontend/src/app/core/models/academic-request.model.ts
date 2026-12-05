import { Course, Seccion } from './course.model';
import { Matricula } from './enrollment.model';
import { User } from './user.model';

export type DiaSemana =
  | 'LUNES'
  | 'MARTES'
  | 'MIERCOLES'
  | 'JUEVES'
  | 'VIERNES'
  | 'SABADO'
  | 'DOMINGO';

export type TipoSolicitud = 'CAMBIO_HORARIO' | 'RECTIFICACION_CURSO' | 'MATRICULA';
export type EstadoSolicitud = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
export type DecisionRevision = 'APROBADA' | 'RECHAZADA';

export interface HorarioCurso {
  idHorario: number;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  aula: string;
  estado: boolean;
  curso: Course;
}

export interface Solicitud {
  idSolicitud: number;
  tipo: TipoSolicitud;
  estado: EstadoSolicitud;
  motivo: string;
  comentarioRevision: string | null;
  diaSemana: DiaSemana | null;
  horaInicio: string | null;
  horaFin: string | null;
  aula: string | null;
  fechaCreacion: string;
  fechaRevision: string | null;
  solicitante?: User | null;
  revisor?: User | null;
  curso?: Course | null;
  cursoDestino?: Course | null;
  matricula?: Matricula | null;
  seccion?: Seccion | null;
  horario?: HorarioCurso | null;
}

export interface HorarioPayload {
  idCurso: number;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  aula: string;
}

export interface SolicitudPayload {
  tipo: TipoSolicitud;
  idCurso?: number;
  idHorario?: number;
  idMatricula?: number;
  idCursoDestino?: number;
  idSeccion?: number;
  diaSemana?: DiaSemana;
  horaInicio?: string;
  horaFin?: string;
  aula?: string;
  motivo: string;
}

export interface OfertaHorario {
  idHorario: number;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
  aula: string | null;
}

export interface OfertaDocente {
  idDocente: number;
  nombre: string;
}

export interface OfertaCurso {
  idCurso: number;
  nombre: string;
  descripcion: string | null;
  docentes: OfertaDocente[];
  horarios: OfertaHorario[];
}

export interface OfertaSeccion {
  idSeccion: number;
  nombreSeccion: string;
  periodoAcademico: string;
  capacidadMaxima: number;
  matriculados: number;
  cuposDisponibles: number;
  estado: boolean;
  cursos: OfertaCurso[];
  yaMatriculado: boolean;
  solicitudPendiente: boolean;
  matriculasActivasPeriodo: number;
}

export interface OfertaAcademica {
  limiteMatriculas: number;
  periodoActual: string | null;
  periodos: string[];
  matriculasActivas: number;
  secciones: OfertaSeccion[];
}

export interface MiClaseAlumno {
  idAlumno: number;
  idMatricula: number;
  nombre: string;
  apellido: string;
  dni: string;
  email: string;
  fechaMatricula: string;
}

export interface MiClaseSolicitud {
  idSolicitud: number;
  tipo: TipoSolicitud;
  estado: EstadoSolicitud;
  motivo: string;
  fechaCreacion: string;
  idSeccion: number | null;
  solicitante: {
    idUsuario: number;
    nombre: string;
    apellido: string;
    dni: string;
    email: string;
  };
}

export interface MiClaseCurso {
  idCurso: number;
  nombre: string;
  descripcion: string | null;
  horarios: OfertaHorario[];
}

export interface MiClaseSeccion {
  idSeccion: number;
  nombreSeccion: string;
  periodoAcademico: string;
  capacidadMaxima: number;
  matriculados: number;
  cursos: MiClaseCurso[];
  alumnos: MiClaseAlumno[];
  solicitudesPendientes: MiClaseSolicitud[];
}

export interface MiClaseResponse {
  docente: string;
  totalClases: number;
  totalAlumnos: number;
  totalPendientes: number;
  clases: MiClaseSeccion[];
}

export interface RevisionSolicitudPayload {
  decision: DecisionRevision;
  comentarioRevision: string;
}

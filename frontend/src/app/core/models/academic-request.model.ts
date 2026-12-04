import { Course } from './course.model';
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

export type TipoSolicitud = 'CAMBIO_HORARIO' | 'RECTIFICACION_CURSO';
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
  diaSemana?: DiaSemana;
  horaInicio?: string;
  horaFin?: string;
  aula?: string;
  motivo: string;
}

export interface RevisionSolicitudPayload {
  decision: DecisionRevision;
  comentarioRevision: string;
}

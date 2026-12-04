export interface Seccion {
  idSeccion?: number;
  nombreSeccion: string;
  periodoAcademico: string;
  capacidadMaxima: number;
  estado: boolean;
}

export interface Course {
  idCurso?: number;
  seccion: Seccion;
  nombre: string;
  descripcion: string;
  estado: boolean;
  fechaCreacion?: string;
}

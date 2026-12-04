export interface RolEntity {
  idRol: number;
  nombreRol: string;
  descripcion?: string;
}

export interface User {
  idUsuario?: number;
  dni: string;
  nombre: string;
  apellido: string;
  email: string;
  password?: string;
  estado?: boolean;
  fechaCreacion?: string;
  rol: RolEntity;
}

export interface Docente {
  idDocente?: number;
  usuario: User;
  especialidad: string;
  gradoAcademico: string;
  telefono?: string;
}

export interface Alumno {
  idAlumno?: number;
  usuario: User;
  dniApoderado?: string;
  telefono?: string;
  fechaNacimiento?: string;
}

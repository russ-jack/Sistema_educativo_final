import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  HorarioCurso,
  HorarioPayload,
  MiClaseResponse,
  OfertaAcademica,
  RevisionSolicitudPayload,
  Solicitud,
  SolicitudPayload
} from '../models/academic-request.model';

@Injectable({
  providedIn: 'root'
})
export class AcademicRequestService {
  private baseUrl = 'http://localhost:9090/api';

  constructor(private http: HttpClient) {}

  getHorarios(): Observable<HorarioCurso[]> {
    return this.http.get<HorarioCurso[]>(`${this.baseUrl}/horarios`);
  }

  getHorariosByCurso(idCurso: number): Observable<HorarioCurso[]> {
    return this.http.get<HorarioCurso[]>(`${this.baseUrl}/horarios/curso/${idCurso}`);
  }

  createHorario(payload: HorarioPayload): Observable<HorarioCurso> {
    return this.http.post<HorarioCurso>(`${this.baseUrl}/horarios`, payload);
  }

  updateHorario(idHorario: number, payload: HorarioPayload): Observable<HorarioCurso> {
    return this.http.put<HorarioCurso>(`${this.baseUrl}/horarios/${idHorario}`, payload);
  }

  deleteHorario(idHorario: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/horarios/${idHorario}`);
  }

  getSolicitudes(): Observable<Solicitud[]> {
    return this.http.get<Solicitud[]>(`${this.baseUrl}/solicitudes`);
  }

  getOfertaAcademica(): Observable<OfertaAcademica> {
    return this.http.get<OfertaAcademica>(`${this.baseUrl}/oferta-academica`);
  }

  getMiClase(): Observable<MiClaseResponse> {
    return this.http.get<MiClaseResponse>(`${this.baseUrl}/mi-clase`);
  }

  createSolicitud(payload: SolicitudPayload): Observable<Solicitud> {
    return this.http.post<Solicitud>(`${this.baseUrl}/solicitudes`, payload);
  }

  revisarSolicitud(idSolicitud: number, payload: RevisionSolicitudPayload): Observable<Solicitud> {
    return this.http.put<Solicitud>(`${this.baseUrl}/solicitudes/${idSolicitud}/revision`, payload);
  }
}

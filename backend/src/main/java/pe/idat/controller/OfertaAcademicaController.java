package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.idat.model.Alumno;
import pe.idat.model.AsignacionCurso;
import pe.idat.model.Curso;
import pe.idat.model.Docente;
import pe.idat.model.HorarioCurso;
import pe.idat.model.Matricula;
import pe.idat.model.Seccion;
import pe.idat.model.Solicitud;
import pe.idat.model.Usuario;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.HorarioCursoRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.repository.SeccionRepository;
import pe.idat.repository.SolicitudRepository;
import pe.idat.security.AcademicSecurityService;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api")
public class OfertaAcademicaController {

    private static final int LIMITE_MATRICULAS = 5;

    private final SeccionRepository seccionRepository;
    private final CursoRepository cursoRepository;
    private final HorarioCursoRepository horarioRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final MatriculaRepository matriculaRepository;
    private final SolicitudRepository solicitudRepository;
    private final AcademicSecurityService securityService;

    public OfertaAcademicaController(SeccionRepository seccionRepository,
                                     CursoRepository cursoRepository,
                                     HorarioCursoRepository horarioRepository,
                                     AsignacionCursoRepository asignacionRepository,
                                     MatriculaRepository matriculaRepository,
                                     SolicitudRepository solicitudRepository,
                                     AcademicSecurityService securityService) {
        this.seccionRepository = seccionRepository;
        this.cursoRepository = cursoRepository;
        this.horarioRepository = horarioRepository;
        this.asignacionRepository = asignacionRepository;
        this.matriculaRepository = matriculaRepository;
        this.solicitudRepository = solicitudRepository;
        this.securityService = securityService;
    }

    /**
     * Oferta académica visible para el alumno: secciones activas con sus cursos,
     * docentes, horarios, cupos y el estado de su propia matrícula.
     */
    @GetMapping("/oferta-academica")
    public ResponseEntity<?> ofertaAcademica(Authentication authentication) {
        Usuario usuario = securityService.currentUsuario(authentication).orElse(null);
        if (usuario == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Autenticación requerida."));
        }
        Alumno alumno = securityService.isAlumno(authentication)
                ? securityService.currentAlumno(authentication).orElse(null)
                : null;

        List<Seccion> secciones = seccionRepository.findAll().stream()
                .filter(seccion -> Boolean.TRUE.equals(seccion.getEstado()))
                .sorted(Comparator.comparing(Seccion::getPeriodoAcademico).reversed()
                        .thenComparing(Seccion::getNombreSeccion))
                .toList();

        Set<String> periodos = new LinkedHashSet<>();
        List<Map<String, Object>> seccionesDto = new ArrayList<>();

        for (Seccion seccion : secciones) {
            List<Curso> cursos = cursoRepository.findBySeccionIdSeccion(seccion.getIdSeccion()).stream()
                    .filter(curso -> Boolean.TRUE.equals(curso.getEstado()))
                    .toList();
            if (cursos.isEmpty()) continue;

            periodos.add(seccion.getPeriodoAcademico());
            long matriculados = matriculaRepository.countBySeccionIdSeccionAndEstado(
                    seccion.getIdSeccion(), true);
            int capacidad = seccion.getCapacidadMaxima() == null ? 0 : seccion.getCapacidadMaxima();

            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("idSeccion", seccion.getIdSeccion());
            dto.put("nombreSeccion", seccion.getNombreSeccion());
            dto.put("periodoAcademico", seccion.getPeriodoAcademico());
            dto.put("capacidadMaxima", capacidad);
            dto.put("matriculados", matriculados);
            dto.put("cuposDisponibles", Math.max(0, capacidad - (int) matriculados));
            dto.put("estado", seccion.getEstado());
            dto.put("cursos", cursosDto(cursos));

            if (alumno != null) {
                dto.put("yaMatriculado", matriculaRepository
                        .existsByAlumnoIdAlumnoAndSeccionIdSeccionAndEstado(
                                alumno.getIdAlumno(), seccion.getIdSeccion(), true));
                dto.put("solicitudPendiente", solicitudRepository
                        .existsBySolicitanteIdUsuarioAndSeccionIdSeccionAndTipoAndEstado(
                                usuario.getIdUsuario(), seccion.getIdSeccion(), "MATRICULA", "PENDIENTE"));
                dto.put("matriculasActivasPeriodo", matriculaRepository
                        .countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                                alumno.getIdAlumno(), seccion.getPeriodoAcademico(), true));
            } else {
                dto.put("yaMatriculado", false);
                dto.put("solicitudPendiente", false);
                dto.put("matriculasActivasPeriodo", 0);
            }
            seccionesDto.add(dto);
        }

        String periodoActual = periodos.isEmpty() ? null : periodos.iterator().next();
        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("limiteMatriculas", LIMITE_MATRICULAS);
        respuesta.put("periodoActual", periodoActual);
        respuesta.put("periodos", new ArrayList<>(periodos));
        respuesta.put("secciones", seccionesDto);
        if (alumno != null && periodoActual != null) {
            respuesta.put("matriculasActivas", matriculaRepository
                    .countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                            alumno.getIdAlumno(), periodoActual, true));
        } else {
            respuesta.put("matriculasActivas", 0);
        }
        return ResponseEntity.ok(respuesta);
    }

    /**
     * Vista "Mi clase" del docente: secciones que tiene asignadas, cursos,
     * horarios, alumnos matriculados y solicitudes de matrícula pendientes.
     */
    @GetMapping("/mi-clase")
    public ResponseEntity<?> miClase(Authentication authentication) {
        Docente docente = securityService.currentDocente(authentication).orElse(null);
        if (docente == null) {
            return ResponseEntity.status(403)
                    .body(Map.of("message", "Solo un docente puede consultar su clase."));
        }

        Map<Integer, List<AsignacionCurso>> porSeccion = new LinkedHashMap<>();
        for (AsignacionCurso asignacion : asignacionRepository.findByDocenteIdDocente(docente.getIdDocente())) {
            if (!Boolean.TRUE.equals(asignacion.getEstado())) continue;
            Curso curso = asignacion.getCurso();
            if (curso == null || !Boolean.TRUE.equals(curso.getEstado())) continue;
            porSeccion.computeIfAbsent(curso.getSeccion().getIdSeccion(), id -> new ArrayList<>())
                    .add(asignacion);
        }

        List<Map<String, Object>> clases = new ArrayList<>();
        int totalAlumnos = 0;
        int totalPendientes = 0;

        for (Map.Entry<Integer, List<AsignacionCurso>> entry : porSeccion.entrySet()) {
            Seccion seccion = entry.getValue().get(0).getCurso().getSeccion();
            List<Map<String, Object>> cursosDto = new ArrayList<>();
            for (AsignacionCurso asignacion : entry.getValue()) {
                Curso curso = asignacion.getCurso();
                Map<String, Object> cursoDto = new LinkedHashMap<>();
                cursoDto.put("idCurso", curso.getIdCurso());
                cursoDto.put("nombre", curso.getNombre());
                cursoDto.put("descripcion", curso.getDescripcion());
                cursoDto.put("horarios", horariosDto(curso.getIdCurso()));
                cursosDto.add(cursoDto);
            }

            List<Map<String, Object>> alumnos = new ArrayList<>();
            for (Matricula matricula : matriculaRepository.findBySeccionIdSeccion(seccion.getIdSeccion())) {
                if (!Boolean.TRUE.equals(matricula.getEstado())) continue;
                alumnos.add(alumnoDto(matricula));
            }

            List<Map<String, Object>> pendientes = new ArrayList<>();
            for (Solicitud solicitud : solicitudRepository.findBySeccionIdSeccionAndTipoAndEstado(
                    seccion.getIdSeccion(), "MATRICULA", "PENDIENTE")) {
                pendientes.add(solicitudDto(solicitud));
            }

            totalAlumnos += alumnos.size();
            totalPendientes += pendientes.size();

            Map<String, Object> clase = new LinkedHashMap<>();
            clase.put("idSeccion", seccion.getIdSeccion());
            clase.put("nombreSeccion", seccion.getNombreSeccion());
            clase.put("periodoAcademico", seccion.getPeriodoAcademico());
            clase.put("capacidadMaxima", seccion.getCapacidadMaxima());
            clase.put("matriculados", alumnos.size());
            clase.put("cursos", cursosDto);
            clase.put("alumnos", alumnos);
            clase.put("solicitudesPendientes", pendientes);
            clases.add(clase);
        }

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("docente", docente.getUsuario().getNombre() + " " + docente.getUsuario().getApellido());
        respuesta.put("totalClases", clases.size());
        respuesta.put("totalAlumnos", totalAlumnos);
        respuesta.put("totalPendientes", totalPendientes);
        respuesta.put("clases", clases);
        return ResponseEntity.ok(respuesta);
    }

    private List<Map<String, Object>> cursosDto(List<Curso> cursos) {
        List<Map<String, Object>> resultado = new ArrayList<>();
        for (Curso curso : cursos) {
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("idCurso", curso.getIdCurso());
            dto.put("nombre", curso.getNombre());
            dto.put("descripcion", curso.getDescripcion());
            dto.put("docentes", docentesDto(curso.getIdCurso()));
            dto.put("horarios", horariosDto(curso.getIdCurso()));
            resultado.add(dto);
        }
        return resultado;
    }

    private List<Map<String, Object>> docentesDto(Integer idCurso) {
        List<Map<String, Object>> docentes = new ArrayList<>();
        for (AsignacionCurso asignacion : asignacionRepository.findByCursoIdCurso(idCurso)) {
            if (!Boolean.TRUE.equals(asignacion.getEstado())) continue;
            Usuario usuario = asignacion.getDocente().getUsuario();
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("idDocente", asignacion.getDocente().getIdDocente());
            dto.put("nombre", usuario.getNombre() + " " + usuario.getApellido());
            docentes.add(dto);
        }
        return docentes;
    }

    private List<Map<String, Object>> horariosDto(Integer idCurso) {
        List<Map<String, Object>> horarios = new ArrayList<>();
        for (HorarioCurso horario : horarioRepository.findByCursoIdCurso(idCurso)) {
            if (!Boolean.TRUE.equals(horario.getEstado())) continue;
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("idHorario", horario.getIdHorario());
            dto.put("diaSemana", horario.getDiaSemana());
            dto.put("horaInicio", horario.getHoraInicio().toString());
            dto.put("horaFin", horario.getHoraFin().toString());
            dto.put("aula", horario.getAula());
            horarios.add(dto);
        }
        return horarios;
    }

    private Map<String, Object> alumnoDto(Matricula matricula) {
        Usuario usuario = matricula.getAlumno().getUsuario();
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idAlumno", matricula.getAlumno().getIdAlumno());
        dto.put("idMatricula", matricula.getIdMatricula());
        dto.put("nombre", usuario.getNombre());
        dto.put("apellido", usuario.getApellido());
        dto.put("dni", usuario.getDni());
        dto.put("email", usuario.getEmail());
        dto.put("fechaMatricula", matricula.getFechaMatricula());
        return dto;
    }

    private Map<String, Object> solicitudDto(Solicitud solicitud) {
        Usuario usuario = solicitud.getSolicitante();
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idSolicitud", solicitud.getIdSolicitud());
        dto.put("tipo", solicitud.getTipo());
        dto.put("estado", solicitud.getEstado());
        dto.put("motivo", solicitud.getMotivo());
        dto.put("fechaCreacion", solicitud.getFechaCreacion());
        dto.put("idSeccion", solicitud.getSeccion() == null ? null : solicitud.getSeccion().getIdSeccion());
        dto.put("solicitante", Map.of(
                "idUsuario", usuario.getIdUsuario(),
                "nombre", usuario.getNombre(),
                "apellido", usuario.getApellido(),
                "dni", usuario.getDni(),
                "email", usuario.getEmail()));
        return dto;
    }
}

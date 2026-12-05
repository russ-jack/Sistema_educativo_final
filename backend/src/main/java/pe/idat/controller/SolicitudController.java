package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.*;
import pe.idat.repository.*;
import pe.idat.security.AcademicSecurityService;
import pe.idat.security.HorarioValidationService;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/solicitudes")
public class SolicitudController {

    private final SolicitudRepository solicitudRepository;
    private final UsuarioRepository usuarioRepository;
    private final CursoRepository cursoRepository;
    private final MatriculaRepository matriculaRepository;
    private final HorarioCursoRepository horarioRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final NotaCursoRepository notaRepository;
    private final AlumnoRepository alumnoRepository;
    private final SeccionRepository seccionRepository;
    private final AcademicSecurityService securityService;
    private final HorarioValidationService validationService;

    public SolicitudController(SolicitudRepository solicitudRepository,
                               UsuarioRepository usuarioRepository,
                               CursoRepository cursoRepository,
                               MatriculaRepository matriculaRepository,
                               HorarioCursoRepository horarioRepository,
                               AsignacionCursoRepository asignacionRepository,
                               NotaCursoRepository notaRepository,
                               AlumnoRepository alumnoRepository,
                               SeccionRepository seccionRepository,
                               AcademicSecurityService securityService,
                               HorarioValidationService validationService) {
        this.solicitudRepository = solicitudRepository;
        this.usuarioRepository = usuarioRepository;
        this.cursoRepository = cursoRepository;
        this.matriculaRepository = matriculaRepository;
        this.horarioRepository = horarioRepository;
        this.asignacionRepository = asignacionRepository;
        this.notaRepository = notaRepository;
        this.alumnoRepository = alumnoRepository;
        this.seccionRepository = seccionRepository;
        this.securityService = securityService;
        this.validationService = validationService;
    }

    @GetMapping
    public List<Solicitud> getAll(Authentication authentication) {
        if (securityService.isAdmin(authentication)) return solicitudRepository.findAll();
        if (securityService.isDocente(authentication)) {
            Integer idUsuario = securityService.currentUsuario(authentication).map(Usuario::getIdUsuario).orElse(-1);
            return solicitudRepository.findAll().stream()
                    .filter(solicitud -> solicitud.getSolicitante().getIdUsuario().equals(idUsuario)
                            || canReviewRectification(authentication, solicitud)
                            || canReviewMatricula(authentication, solicitud))
                    .toList();
        }
        if (securityService.isAlumno(authentication)) {
            Integer idUsuario = securityService.currentUsuario(authentication).map(Usuario::getIdUsuario).orElse(-1);
            return solicitudRepository.findBySolicitanteIdUsuario(idUsuario);
        }
        return List.of();
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body, Authentication authentication) {
        Usuario solicitante = securityService.currentUsuario(authentication).orElse(null);
        if (solicitante == null) return unauthorized();

        String tipo = requiredText(body, "tipo").toUpperCase();
        Solicitud solicitud = new Solicitud();
        solicitud.setSolicitante(solicitante);
        solicitud.setMotivo(requiredText(body, "motivo"));
        solicitud.setTipo(tipo);
        solicitud.setEstado("PENDIENTE");

        ResponseEntity<?> error = switch (tipo) {
            case "CAMBIO_HORARIO" -> configureScheduleRequest(solicitud, body, authentication);
            case "RECTIFICACION_CURSO" -> configureRectification(solicitud, body, authentication);
            case "MATRICULA" -> configureMatricula(solicitud, body, authentication);
            default -> badRequest("Tipo de solicitud inválido.");
        };
        if (error != null) return error;
        return ResponseEntity.ok(solicitudRepository.save(solicitud));
    }

    @PutMapping("/{id}/revision")
    @Transactional
    public ResponseEntity<?> review(@PathVariable Integer id,
                                    @RequestBody Map<String, Object> body,
                                    Authentication authentication) {
        Solicitud solicitud = solicitudRepository.findById(id).orElse(null);
        if (solicitud == null) return ResponseEntity.notFound().build();
        if (!"PENDIENTE".equals(solicitud.getEstado())) return badRequest("La solicitud ya fue revisada.");

        Usuario revisor = securityService.currentUsuario(authentication).orElse(null);
        if (revisor == null) return unauthorized();
        String decision = requiredText(body, "decision").toUpperCase();
        if (!decision.equals("APROBADA") && !decision.equals("RECHAZADA")) {
            return badRequest("La decisión debe ser APROBADA o RECHAZADA.");
        }
        String comentarioRevision = optionalText(body, "comentarioRevision");
        if (comentarioRevision.isBlank()) {
            return badRequest("Escribe un comentario para completar la revisión.");
        }

        if ("CAMBIO_HORARIO".equals(solicitud.getTipo())) {
            if (!securityService.isAdmin(authentication)) {
                return forbidden("Los cambios de horario solo los aprueba un administrador.");
            }
            if (decision.equals("APROBADA")) applyScheduleChange(solicitud);
        } else if ("RECTIFICACION_CURSO".equals(solicitud.getTipo())) {
            if (!canReviewRectification(authentication, solicitud)) {
                return forbidden("No tienes asignado un curso de la sección original.");
            }
            if (decision.equals("APROBADA")) applyRectification(solicitud);
        } else if ("MATRICULA".equals(solicitud.getTipo())) {
            if (!canReviewMatricula(authentication, solicitud)) {
                return forbidden("Solo el docente de la sección o un administrador puede revisar esta matrícula.");
            }
            if (decision.equals("APROBADA")) {
                ResponseEntity<?> error = applyMatricula(solicitud);
                if (error != null) return error;
            }
        } else {
            return badRequest("Tipo de solicitud inválido.");
        }

        solicitud.setEstado(decision);
        solicitud.setComentarioRevision(comentarioRevision);
        solicitud.setRevisor(revisor);
        solicitud.setFechaRevision(LocalDateTime.now());
        return ResponseEntity.ok(solicitudRepository.save(solicitud));
    }

    private ResponseEntity<?> configureScheduleRequest(Solicitud solicitud,
                                                        Map<String, Object> body,
                                                        Authentication authentication) {
        if (!securityService.isDocente(authentication)) {
            return forbidden("Solo un docente puede solicitar cambios de horario.");
        }
        Integer idCurso = requiredInteger(body, "idCurso");
        if (!securityService.canManageCourse(authentication, idCurso)) {
            return forbidden("Solo puedes solicitar cambios para tus cursos asignados.");
        }
        Curso curso = cursoRepository.findById(idCurso).orElse(null);
        if (curso == null) return ResponseEntity.notFound().build();

        HorarioCurso horario = null;
        if (body.get("idHorario") != null) {
            horario = horarioRepository.findById(requiredInteger(body, "idHorario")).orElse(null);
            if (horario == null || !horario.getCurso().getIdCurso().equals(idCurso)) {
                return badRequest("El horario indicado no pertenece al curso.");
            }
        }
        String dia = requiredText(body, "diaSemana").toUpperCase();
        LocalTime inicio = requiredTime(body, "horaInicio");
        LocalTime fin = requiredTime(body, "horaFin");
        String aula = optionalText(body, "aula");
        validationService.validateHorario(curso, dia, inicio, fin, aula,
                horario == null ? null : horario.getIdHorario());

        solicitud.setCurso(curso);
        solicitud.setHorario(horario);
        solicitud.setDiaSemana(dia);
        solicitud.setHoraInicio(inicio);
        solicitud.setHoraFin(fin);
        solicitud.setAula(aula);
        return null;
    }

    private ResponseEntity<?> configureMatricula(Solicitud solicitud,
                                                 Map<String, Object> body,
                                                 Authentication authentication) {
        if (!securityService.isAlumno(authentication)) {
            return forbidden("Solo un alumno puede solicitar matrícula.");
        }
        Alumno alumno = securityService.currentAlumno(authentication).orElse(null);
        if (alumno == null) return badRequest("No se encontró tu perfil de alumno.");

        Integer idSeccion = requiredInteger(body, "idSeccion");
        Seccion seccion = seccionRepository.findById(idSeccion).orElse(null);
        if (seccion == null) return ResponseEntity.notFound().build();
        if (!Boolean.TRUE.equals(seccion.getEstado())) {
            return badRequest("La sección está inactiva.");
        }
        if (matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                alumno.getIdAlumno(), idSeccion)) {
            return badRequest("Ya estás matriculado en esta sección.");
        }
        if (solicitudRepository.existsBySolicitanteIdUsuarioAndSeccionIdSeccionAndTipoAndEstado(
                solicitud.getSolicitante().getIdUsuario(), idSeccion, "MATRICULA", "PENDIENTE")) {
            return badRequest("Ya tienes una solicitud de matrícula pendiente para esta sección.");
        }

        String periodo = seccion.getPeriodoAcademico();
        long activas = matriculaRepository.countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                alumno.getIdAlumno(), periodo, true);
        if (activas >= 5) {
            return badRequest("Límite alcanzado: máximo 5 matrículas activas para el periodo " + periodo + ".");
        }
        long matriculados = matriculaRepository.countBySeccionIdSeccionAndEstado(idSeccion, true);
        if (matriculados >= seccion.getCapacidadMaxima()) {
            return badRequest("La sección alcanzó su capacidad máxima.");
        }
        validationService.validateMatricula(alumno, seccion, null);

        solicitud.setSeccion(seccion);
        return null;
    }

    private ResponseEntity<?> configureRectification(Solicitud solicitud,
                                                     Map<String, Object> body,
                                                     Authentication authentication) {
        if (!securityService.isAlumno(authentication)) {
            return forbidden("Solo un alumno puede solicitar una rectificación de curso.");
        }
        Matricula matricula = matriculaRepository.findById(requiredInteger(body, "idMatricula")).orElse(null);
        if (matricula == null) return ResponseEntity.notFound().build();
        if (!securityService.canReadAlumno(authentication, matricula.getAlumno().getIdAlumno())) {
            return forbidden("No puedes rectificar la matrícula de otro alumno.");
        }
        Curso destino = cursoRepository.findById(requiredInteger(body, "idCursoDestino")).orElse(null);
        if (destino == null) return ResponseEntity.notFound().build();

        solicitud.setMatricula(matricula);
        solicitud.setCursoDestino(destino);
        cursoRepository.findBySeccionIdSeccion(matricula.getSeccion().getIdSeccion()).stream()
                .findFirst().ifPresent(solicitud::setCurso);
        if (solicitudRepository.existsByMatriculaIdMatriculaAndCursoDestinoIdCursoAndEstado(
                matricula.getIdMatricula(), destino.getIdCurso(), "PENDIENTE")) {
            return badRequest("Ya tienes una rectificación pendiente para este curso destino.");
        }
        return validateRectification(matricula, destino);
    }

    private void applyScheduleChange(Solicitud solicitud) {
        Curso curso = solicitud.getCurso();
        validationService.validateHorario(curso, solicitud.getDiaSemana(), solicitud.getHoraInicio(),
                solicitud.getHoraFin(), solicitud.getAula(),
                solicitud.getHorario() == null ? null : solicitud.getHorario().getIdHorario());

        HorarioCurso horario = solicitud.getHorario();
        if (horario == null) {
            horario = horarioRepository.findByCursoIdCursoAndDiaSemanaAndHoraInicioAndHoraFin(
                    curso.getIdCurso(), solicitud.getDiaSemana(), solicitud.getHoraInicio(), solicitud.getHoraFin())
                    .orElseGet(HorarioCurso::new);
        }
        horario.setCurso(curso);
        horario.setDiaSemana(solicitud.getDiaSemana());
        horario.setHoraInicio(solicitud.getHoraInicio());
        horario.setHoraFin(solicitud.getHoraFin());
        horario.setAula(solicitud.getAula());
        horario.setEstado(true);
        solicitud.setHorario(horarioRepository.save(horario));
    }

    private void applyRectification(Solicitud solicitud) {
        ResponseEntity<?> error = validateRectification(solicitud.getMatricula(), solicitud.getCursoDestino());
        if (error != null) throw new IllegalArgumentException(((Map<?, ?>) error.getBody()).get("message").toString());
        Matricula matricula = solicitud.getMatricula();
        matricula.setSeccion(solicitud.getCursoDestino().getSeccion());
        matriculaRepository.save(matricula);
    }

    private ResponseEntity<?> applyMatricula(Solicitud solicitud) {
        if (solicitud.getSeccion() == null) {
            return badRequest("La solicitud no tiene una sección asociada.");
        }
        Alumno alumno = alumnoRepository.findByUsuarioIdUsuario(
                solicitud.getSolicitante().getIdUsuario()).orElse(null);
        if (alumno == null) return badRequest("El solicitante no tiene perfil de alumno.");

        Seccion seccion = seccionRepository.findByIdWithLock(
                solicitud.getSeccion().getIdSeccion()).orElse(null);
        alumno = alumnoRepository.findByIdWithLock(alumno.getIdAlumno()).orElse(null);
        if (seccion == null || alumno == null) return ResponseEntity.notFound().build();

        if (!Boolean.TRUE.equals(seccion.getEstado())) {
            return badRequest("La sección está inactiva.");
        }
        if (matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                alumno.getIdAlumno(), seccion.getIdSeccion())) {
            return badRequest("El alumno ya está matriculado en esta sección.");
        }
        String periodo = seccion.getPeriodoAcademico();
        long activas = matriculaRepository.countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                alumno.getIdAlumno(), periodo, true);
        if (activas >= 5) {
            return badRequest("Límite alcanzado: máximo 5 matrículas activas para el periodo " + periodo + ".");
        }
        long matriculados = matriculaRepository.countBySeccionIdSeccionAndEstado(
                seccion.getIdSeccion(), true);
        if (matriculados >= seccion.getCapacidadMaxima()) {
            return badRequest("La sección alcanzó su capacidad máxima.");
        }
        validationService.validateMatricula(alumno, seccion, null);

        Matricula matricula = new Matricula();
        matricula.setAlumno(alumno);
        matricula.setSeccion(seccion);
        matricula.setFechaMatricula(java.time.LocalDate.now());
        matriculaRepository.save(matricula);
        return null;
    }

    private ResponseEntity<?> validateRectification(Matricula matricula, Curso destino) {
        if (!Boolean.TRUE.equals(destino.getEstado())) return badRequest("El curso destino está inactivo.");
        Seccion origen = matricula.getSeccion();
        Seccion seccionDestino = destino.getSeccion();
        if (origen.getIdSeccion().equals(seccionDestino.getIdSeccion())) {
            return badRequest("El curso destino pertenece a la misma sección actual.");
        }
        boolean tieneNotas = notaRepository.findByAlumnoIdAlumno(matricula.getAlumno().getIdAlumno()).stream()
                .anyMatch(nota -> nota.getCurso().getSeccion().getIdSeccion().equals(origen.getIdSeccion()));
        if (tieneNotas) return badRequest("No se puede rectificar una matrícula que ya tiene notas registradas.");
        if (matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                matricula.getAlumno().getIdAlumno(), seccionDestino.getIdSeccion())) {
            return badRequest("El alumno ya tiene una matrícula en la sección destino.");
        }
        long capacidad = matriculaRepository.countBySeccionIdSeccionAndEstado(seccionDestino.getIdSeccion(), true);
        if (capacidad >= seccionDestino.getCapacidadMaxima()) {
            return badRequest("La sección destino alcanzó su capacidad máxima.");
        }
        long activas = matriculaRepository.countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                matricula.getAlumno().getIdAlumno(), seccionDestino.getPeriodoAcademico(), true);
        boolean mismoPeriodo = origen.getPeriodoAcademico().equals(seccionDestino.getPeriodoAcademico());
        if ((!mismoPeriodo && activas >= 5) || (mismoPeriodo && activas > 5)) {
            return badRequest("El alumno ya alcanzó el máximo de 5 matrículas activas en ese periodo.");
        }
        validationService.validateMatricula(matricula.getAlumno(), seccionDestino, matricula.getIdMatricula());
        return null;
    }

    private boolean canReviewRectification(Authentication authentication, Solicitud solicitud) {
        if (securityService.isAdmin(authentication)) return true;
        if (!securityService.isDocente(authentication)
                || !"RECTIFICACION_CURSO".equals(solicitud.getTipo())
                || solicitud.getMatricula() == null) return false;

        return securityService.currentDocente(authentication)
                .map(docente -> cursoRepository.findBySeccionIdSeccion(
                        solicitud.getMatricula().getSeccion().getIdSeccion()).stream()
                        .anyMatch(curso -> asignacionRepository
                                .existsByDocenteIdDocenteAndCursoIdCursoAndEstado(
                                        docente.getIdDocente(), curso.getIdCurso(), true)))
                .orElse(false);
    }

    private boolean canReviewMatricula(Authentication authentication, Solicitud solicitud) {
        if (securityService.isAdmin(authentication)) return true;
        if (!securityService.isDocente(authentication)
                || !"MATRICULA".equals(solicitud.getTipo())
                || solicitud.getSeccion() == null) return false;

        return securityService.currentDocente(authentication)
                .map(docente -> cursoRepository.findBySeccionIdSeccion(
                        solicitud.getSeccion().getIdSeccion()).stream()
                        .anyMatch(curso -> asignacionRepository
                                .existsByDocenteIdDocenteAndCursoIdCursoAndEstado(
                                        docente.getIdDocente(), curso.getIdCurso(), true)))
                .orElse(false);
    }

    private Integer requiredInteger(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null) throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        try { return Integer.valueOf(value.toString()); }
        catch (NumberFormatException exception) { throw new IllegalArgumentException("El campo " + field + " debe ser entero."); }
    }

    private LocalTime requiredTime(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null) throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        return LocalTime.parse(value.toString());
    }

    private String requiredText(Map<String, Object> body, String field) {
        String value = optionalText(body, field);
        if (value.isBlank()) throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        return value;
    }

    private String optionalText(Map<String, Object> body, String field) {
        Object value = body.get(field);
        return value == null ? "" : value.toString().trim();
    }

    private ResponseEntity<Map<String, String>> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    private ResponseEntity<Map<String, String>> forbidden(String message) {
        return ResponseEntity.status(403).body(Map.of("message", message));
    }

    private ResponseEntity<Map<String, String>> unauthorized() {
        return ResponseEntity.status(401).body(Map.of("message", "Autenticación requerida."));
    }
}

package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.Alumno;
import pe.idat.model.Curso;
import pe.idat.model.NotaCurso;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.repository.NotaCursoRepository;
import pe.idat.security.AcademicSecurityService;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notas")
public class NotaController {

    private static final int MAX_NOTAS_POR_CURSO = 3;
    private static final BigDecimal CALIFICACION_MINIMA = BigDecimal.ZERO;
    private static final BigDecimal CALIFICACION_MAXIMA = new BigDecimal("20");
    private static final BigDecimal PONDERACION_MINIMA = BigDecimal.ONE;
    private static final BigDecimal PONDERACION_MAXIMA = new BigDecimal("100");

    private final NotaCursoRepository notaCursoRepository;
    private final CursoRepository cursoRepository;
    private final AlumnoRepository alumnoRepository;
    private final MatriculaRepository matriculaRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final AcademicSecurityService securityService;

    public NotaController(NotaCursoRepository notaCursoRepository,
                          CursoRepository cursoRepository,
                          AlumnoRepository alumnoRepository,
                          MatriculaRepository matriculaRepository,
                          AsignacionCursoRepository asignacionRepository,
                          AcademicSecurityService securityService) {
        this.notaCursoRepository = notaCursoRepository;
        this.cursoRepository = cursoRepository;
        this.alumnoRepository = alumnoRepository;
        this.matriculaRepository = matriculaRepository;
        this.asignacionRepository = asignacionRepository;
        this.securityService = securityService;
    }

    @GetMapping
    public List<NotaCurso> getAll(Authentication authentication) {
        if (securityService.isAdmin(authentication)) return notaCursoRepository.findAll();
        if (!securityService.isDocente(authentication)) return List.of();

        return securityService.currentDocente(authentication)
                .map(docente -> {
                    List<Integer> idsCursos = asignacionRepository.findByDocenteIdDocente(docente.getIdDocente())
                            .stream()
                            .filter(asignacion -> Boolean.TRUE.equals(asignacion.getEstado()))
                            .map(asignacion -> asignacion.getCurso().getIdCurso())
                            .distinct()
                            .toList();
                    if (idsCursos.isEmpty()) return List.<NotaCurso>of();
                    return notaCursoRepository.findByCursoIdCursoIn(idsCursos);
                })
                .orElse(List.of());
    }

    @GetMapping("/alumno/{idAlumno}")
    public ResponseEntity<?> getByAlumno(@PathVariable Integer idAlumno, Authentication authentication) {
        if (!securityService.canReadAlumno(authentication, idAlumno)) {
            return forbidden("No puedes consultar las notas de otro alumno.");
        }
        return ResponseEntity.ok(notaCursoRepository.findByAlumnoIdAlumno(idAlumno));
    }

    @GetMapping("/curso/{idCurso}")
    public List<NotaCurso> getByCurso(@PathVariable Integer idCurso) {
        return notaCursoRepository.findByCursoIdCurso(idCurso);
    }

    @GetMapping("/promedio")
    public ResponseEntity<?> getPromedio(@RequestParam Integer idCurso,
                                         @RequestParam Integer idAlumno,
                                         Authentication authentication) {
        if (!securityService.canReadAlumno(authentication, idAlumno)
                || !securityService.canReadCourse(authentication, idCurso)) {
            return forbidden("No tienes acceso al promedio solicitado.");
        }

        List<NotaCurso> notas = notaCursoRepository
                .findByCursoIdCursoAndAlumnoIdAlumno(idCurso, idAlumno);
        BigDecimal sumaPesos = sumarPesos(notas, null);
        BigDecimal sumaPonderada = BigDecimal.ZERO;

        for (NotaCurso nota : notas) {
            sumaPonderada = sumaPonderada.add(nota.getCalificacion().multiply(nota.getPonderacion()));
        }

        BigDecimal promedio = sumaPesos.compareTo(BigDecimal.ZERO) > 0
                ? sumaPonderada.divide(sumaPesos, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        return ResponseEntity.ok(Map.of(
                "idCurso", idCurso,
                "idAlumno", idAlumno,
                "cantidadEvaluaciones", notas.size(),
                "sumaPonderaciones", sumaPesos,
                "promedioPonderado", promedio,
                "notas", notas
        ));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body, Authentication authentication) {
        Integer idCurso = requiredInteger(body, "idCurso");
        Integer idAlumno = requiredInteger(body, "idAlumno");
        if (!securityService.canManageCourse(authentication, idCurso)) {
            return forbidden("Solo el docente asignado o un administrador puede registrar notas en este curso.");
        }

        Curso curso = cursoRepository.findByIdWithLock(idCurso).orElse(null);
        Alumno alumno = alumnoRepository.findById(idAlumno).orElse(null);
        if (curso == null || alumno == null) return ResponseEntity.notFound().build();
        if (!Boolean.TRUE.equals(curso.getEstado())) return badRequest("No se pueden registrar notas en un curso inactivo.");
        if (!matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccionAndEstado(
                idAlumno, curso.getSeccion().getIdSeccion(), true)) {
            return badRequest("El alumno no tiene una matrícula activa en la sección del curso.");
        }

        List<NotaCurso> existentes = notaCursoRepository
                .findByCursoIdCursoAndAlumnoIdAlumno(idCurso, idAlumno);
        if (existentes.size() >= MAX_NOTAS_POR_CURSO) {
            return badRequest("Límite alcanzado: máximo 3 evaluaciones por alumno y curso.");
        }

        String nombre = requiredText(body, "nombreEvaluacion");
        BigDecimal calificacion = requiredDecimal(body, "calificacion");
        BigDecimal ponderacion = requiredDecimal(body, "ponderacion");
        ResponseEntity<?> validationError = validateValues(calificacion, ponderacion, existentes, null);
        if (validationError != null) return validationError;

        NotaCurso nota = new NotaCurso();
        nota.setCurso(curso);
        nota.setAlumno(alumno);
        nota.setNombreEvaluacion(nombre);
        nota.setCalificacion(calificacion);
        nota.setPonderacion(ponderacion);

        return ResponseEntity.ok(notaCursoRepository.save(nota));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Integer id,
                                    @RequestBody Map<String, Object> body,
                                    Authentication authentication) {
        NotaCurso nota = notaCursoRepository.findById(id).orElse(null);
        if (nota == null) return ResponseEntity.notFound().build();
        if (!securityService.canManageCourse(authentication, nota.getCurso().getIdCurso())) {
            return forbidden("Solo el docente asignado o un administrador puede editar estas notas.");
        }

        String nombre = body.get("nombreEvaluacion") == null
                ? nota.getNombreEvaluacion() : requiredText(body, "nombreEvaluacion");
        BigDecimal calificacion = body.get("calificacion") == null
                ? nota.getCalificacion() : requiredDecimal(body, "calificacion");
        BigDecimal ponderacion = body.get("ponderacion") == null
                ? nota.getPonderacion() : requiredDecimal(body, "ponderacion");

        List<NotaCurso> existentes = notaCursoRepository.findByCursoIdCursoAndAlumnoIdAlumno(
                nota.getCurso().getIdCurso(), nota.getAlumno().getIdAlumno());
        ResponseEntity<?> validationError = validateValues(calificacion, ponderacion, existentes, id);
        if (validationError != null) return validationError;

        nota.setNombreEvaluacion(nombre);
        nota.setCalificacion(calificacion);
        nota.setPonderacion(ponderacion);
        return ResponseEntity.ok(notaCursoRepository.save(nota));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Integer id, Authentication authentication) {
        NotaCurso nota = notaCursoRepository.findById(id).orElse(null);
        if (nota == null) return ResponseEntity.notFound().build();
        if (!securityService.canManageCourse(authentication, nota.getCurso().getIdCurso())) {
            return forbidden("Solo el docente asignado o un administrador puede eliminar estas notas.");
        }
        notaCursoRepository.delete(nota);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<?> validateValues(BigDecimal calificacion,
                                             BigDecimal ponderacion,
                                             List<NotaCurso> existentes,
                                             Integer idNotaActual) {
        if (calificacion.compareTo(CALIFICACION_MINIMA) < 0 || calificacion.compareTo(CALIFICACION_MAXIMA) > 0) {
            return badRequest("La calificación debe estar entre 0 y 20.");
        }
        if (ponderacion.compareTo(PONDERACION_MINIMA) < 0 || ponderacion.compareTo(PONDERACION_MAXIMA) > 0) {
            return badRequest("La ponderación debe estar entre 1 y 100.");
        }

        BigDecimal totalPesos = sumarPesos(existentes, idNotaActual).add(ponderacion);
        if (totalPesos.compareTo(PONDERACION_MAXIMA) > 0) {
            return badRequest("La suma de ponderaciones por alumno y curso no puede superar 100%.");
        }
        return null;
    }

    private BigDecimal sumarPesos(List<NotaCurso> notas, Integer idNotaExcluida) {
        return notas.stream()
                .filter(nota -> idNotaExcluida == null || !nota.getIdNota().equals(idNotaExcluida))
                .map(NotaCurso::getPonderacion)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private Integer requiredInteger(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null) throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        try {
            return Integer.valueOf(value.toString());
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException("El campo " + field + " debe ser un número entero.");
        }
    }

    private BigDecimal requiredDecimal(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null) throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        try {
            return new BigDecimal(value.toString());
        } catch (NumberFormatException exception) {
            throw new IllegalArgumentException("El campo " + field + " debe ser numérico.");
        }
    }

    private String requiredText(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null || value.toString().isBlank()) {
            throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        }
        return value.toString().trim();
    }

    private ResponseEntity<Map<String, String>> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    private ResponseEntity<Map<String, String>> forbidden(String message) {
        return ResponseEntity.status(403).body(Map.of("message", message));
    }
}

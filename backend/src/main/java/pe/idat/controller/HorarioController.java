package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.AsignacionCurso;
import pe.idat.model.Curso;
import pe.idat.model.HorarioCurso;
import pe.idat.model.Matricula;
import pe.idat.model.Seccion;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.HorarioCursoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.security.AcademicSecurityService;
import pe.idat.security.HorarioValidationService;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/horarios")
public class HorarioController {

    private final HorarioCursoRepository horarioRepository;
    private final CursoRepository cursoRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final MatriculaRepository matriculaRepository;
    private final AcademicSecurityService securityService;
    private final HorarioValidationService validationService;

    public HorarioController(HorarioCursoRepository horarioRepository,
                             CursoRepository cursoRepository,
                             AsignacionCursoRepository asignacionRepository,
                             MatriculaRepository matriculaRepository,
                             AcademicSecurityService securityService,
                             HorarioValidationService validationService) {
        this.horarioRepository = horarioRepository;
        this.cursoRepository = cursoRepository;
        this.asignacionRepository = asignacionRepository;
        this.matriculaRepository = matriculaRepository;
        this.securityService = securityService;
        this.validationService = validationService;
    }

    @GetMapping
    public List<HorarioCurso> getAll(Authentication authentication) {
        if (securityService.isAdmin(authentication)) return horarioRepository.findAll();
        if (securityService.isDocente(authentication)) {
            List<Integer> cursos = securityService.currentDocente(authentication)
                    .map(docente -> asignacionRepository.findByDocenteIdDocente(docente.getIdDocente()).stream()
                            .filter(a -> Boolean.TRUE.equals(a.getEstado()))
                            .map(AsignacionCurso::getCurso)
                            .map(Curso::getIdCurso)
                            .toList())
                    .orElseGet(List::of);
            return horarioRepository.findAll().stream()
                    .filter(horario -> cursos.contains(horario.getCurso().getIdCurso()))
                    .toList();
        }
        if (securityService.isAlumno(authentication)) {
            List<Integer> secciones = securityService.currentAlumno(authentication)
                    .map(alumno -> matriculaRepository.findByAlumnoIdAlumno(alumno.getIdAlumno()).stream()
                            .filter(m -> Boolean.TRUE.equals(m.getEstado()))
                            .map(Matricula::getSeccion)
                            .map(Seccion::getIdSeccion)
                            .toList())
                    .orElseGet(List::of);
            return horarioRepository.findAll().stream()
                    .filter(horario -> secciones.contains(horario.getCurso().getSeccion().getIdSeccion()))
                    .filter(horario -> Boolean.TRUE.equals(horario.getEstado()))
                    .toList();
        }
        return List.of();
    }

    @GetMapping("/curso/{idCurso}")
    public ResponseEntity<?> getByCurso(@PathVariable Integer idCurso, Authentication authentication) {
        if (!securityService.canReadCourse(authentication, idCurso)) return forbidden("No tienes acceso a este horario.");
        return ResponseEntity.ok(horarioRepository.findByCursoIdCurso(idCurso));
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body, Authentication authentication) {
        if (!securityService.isAdmin(authentication)) return forbidden("Solo un administrador puede crear horarios directamente.");
        Integer idCurso = requiredInteger(body, "idCurso");
        Curso curso = cursoRepository.findById(idCurso).orElse(null);
        if (curso == null) return ResponseEntity.notFound().build();
        if (!Boolean.TRUE.equals(curso.getEstado())) return badRequest("No se puede programar un curso inactivo.");

        String dia = requiredText(body, "diaSemana").toUpperCase();
        LocalTime inicio = requiredTime(body, "horaInicio");
        LocalTime fin = requiredTime(body, "horaFin");
        String aula = optionalText(body, "aula");
        validationService.validateHorario(curso, dia, inicio, fin, aula, null);

        HorarioCurso horario = horarioRepository.findByCursoIdCursoAndDiaSemanaAndHoraInicioAndHoraFin(
                idCurso, dia, inicio, fin).orElseGet(HorarioCurso::new);
        horario.setCurso(curso);
        horario.setDiaSemana(dia);
        horario.setHoraInicio(inicio);
        horario.setHoraFin(fin);
        horario.setAula(aula);
        horario.setEstado(true);
        return ResponseEntity.ok(horarioRepository.save(horario));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Integer id,
                                    @RequestBody Map<String, Object> body,
                                    Authentication authentication) {
        if (!securityService.isAdmin(authentication)) return forbidden("Solo un administrador puede editar horarios directamente.");
        HorarioCurso horario = horarioRepository.findById(id).orElse(null);
        if (horario == null) return ResponseEntity.notFound().build();

        String dia = body.get("diaSemana") == null
                ? horario.getDiaSemana() : requiredText(body, "diaSemana").toUpperCase();
        LocalTime inicio = body.get("horaInicio") == null
                ? horario.getHoraInicio() : requiredTime(body, "horaInicio");
        LocalTime fin = body.get("horaFin") == null
                ? horario.getHoraFin() : requiredTime(body, "horaFin");
        String aula = body.get("aula") == null ? horario.getAula() : optionalText(body, "aula");
        validationService.validateHorario(horario.getCurso(), dia, inicio, fin, aula, id);

        horario.setDiaSemana(dia);
        horario.setHoraInicio(inicio);
        horario.setHoraFin(fin);
        horario.setAula(aula);
        if (body.get("estado") != null) horario.setEstado(Boolean.parseBoolean(body.get("estado").toString()));
        return ResponseEntity.ok(horarioRepository.save(horario));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Integer id, Authentication authentication) {
        if (!securityService.isAdmin(authentication)) return forbidden("Solo un administrador puede eliminar horarios.");
        HorarioCurso horario = horarioRepository.findById(id).orElse(null);
        if (horario == null) return ResponseEntity.notFound().build();
        // Se conserva la referencia histórica de las solicitudes aprobadas.
        horario.setEstado(false);
        horarioRepository.save(horario);
        return ResponseEntity.noContent().build();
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
}

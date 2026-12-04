package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.Alumno;
import pe.idat.model.Curso;
import pe.idat.model.Matricula;
import pe.idat.model.Seccion;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.repository.SeccionRepository;
import pe.idat.security.AcademicSecurityService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/courses")
public class CursoController {

    private final CursoRepository cursoRepository;
    private final SeccionRepository seccionRepository;
    private final MatriculaRepository matriculaRepository;
    private final AcademicSecurityService securityService;

    public CursoController(CursoRepository cursoRepository,
                           SeccionRepository seccionRepository,
                           MatriculaRepository matriculaRepository,
                           AcademicSecurityService securityService) {
        this.cursoRepository = cursoRepository;
        this.seccionRepository = seccionRepository;
        this.matriculaRepository = matriculaRepository;
        this.securityService = securityService;
    }

    @GetMapping
    public List<Curso> getAll(Authentication authentication) {
        if (!securityService.isAlumno(authentication)) {
            return cursoRepository.findAll();
        }

        return securityService.currentAlumno(authentication)
                .map(this::getEnrolledCourses)
                .orElseGet(List::of);
    }

    @GetMapping("/catalogo")
    public List<Curso> getCatalogo() {
        return cursoRepository.findAll().stream()
                .filter(curso -> Boolean.TRUE.equals(curso.getEstado()))
                .toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable Integer id, Authentication authentication) {
        if (!securityService.canReadCourse(authentication, id)) {
            return forbidden("No tienes acceso a este curso.");
        }
        return cursoRepository.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/seccion/{idSeccion}")
    public ResponseEntity<?> getBySeccion(@PathVariable Integer idSeccion, Authentication authentication) {
        if (securityService.isAlumno(authentication)) {
            boolean autorizado = securityService.currentAlumno(authentication)
                    .map(Alumno::getIdAlumno)
                    .map(idAlumno -> matriculaRepository
                            .existsByAlumnoIdAlumnoAndSeccionIdSeccionAndEstado(idAlumno, idSeccion, true))
                    .orElse(false);
            if (!autorizado) return forbidden("No estás matriculado en esta sección.");
        }
        return ResponseEntity.ok(cursoRepository.findBySeccionIdSeccion(idSeccion));
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        Integer idSeccion = requiredInteger(body, "idSeccion");
        Seccion seccion = seccionRepository.findById(idSeccion).orElse(null);
        if (seccion == null) {
            return badRequest("Sección no encontrada");
        }

        Curso curso = new Curso();
        curso.setSeccion(seccion);
        curso.setNombre(requiredText(body, "nombre"));
        curso.setDescripcion(optionalText(body, "descripcion"));
        curso.setEstado(body.get("estado") == null || Boolean.parseBoolean(body.get("estado").toString()));

        return ResponseEntity.ok(cursoRepository.save(curso));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Integer id, @RequestBody Map<String, Object> body) {
        Curso curso = cursoRepository.findById(id).orElse(null);
        if (curso == null) return ResponseEntity.notFound().build();

        if (body.get("nombre") != null) curso.setNombre(requiredText(body, "nombre"));
        if (body.get("descripcion") != null) curso.setDescripcion(optionalText(body, "descripcion"));
        if (body.get("estado") != null) curso.setEstado(Boolean.parseBoolean(body.get("estado").toString()));
        if (body.get("idSeccion") != null) {
            Integer idSeccion = requiredInteger(body, "idSeccion");
            Seccion seccion = seccionRepository.findById(idSeccion).orElse(null);
            if (seccion == null) return badRequest("Sección no encontrada");
            curso.setSeccion(seccion);
        }
        return ResponseEntity.ok(cursoRepository.save(curso));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        if (cursoRepository.existsById(id)) {
            cursoRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    private List<Curso> getEnrolledCourses(Alumno alumno) {
        List<Integer> secciones = matriculaRepository.findByAlumnoIdAlumno(alumno.getIdAlumno()).stream()
                .filter(matricula -> Boolean.TRUE.equals(matricula.getEstado()))
                .map(Matricula::getSeccion)
                .map(Seccion::getIdSeccion)
                .distinct()
                .toList();
        if (secciones.isEmpty()) return List.of();

        return cursoRepository.findBySeccionIdSeccionIn(secciones).stream()
                .filter(curso -> Boolean.TRUE.equals(curso.getEstado()))
                .toList();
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

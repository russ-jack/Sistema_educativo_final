package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.idat.security.AcademicSecurityService;
import pe.idat.security.HorarioValidationService;
import pe.idat.model.*;
import pe.idat.repository.*;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AcademicoController {

    private final DocenteRepository docenteRepository;
    private final AlumnoRepository alumnoRepository;
    private final SeccionRepository seccionRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final MatriculaRepository matriculaRepository;
    private final UsuarioRepository usuarioRepository;
    private final CursoRepository cursoRepository;
    private final AcademicSecurityService securityService;
    private final HorarioValidationService horarioValidationService;

    public AcademicoController(DocenteRepository docenteRepository,
                               AlumnoRepository alumnoRepository,
                               SeccionRepository seccionRepository,
                               AsignacionCursoRepository asignacionRepository,
                               MatriculaRepository matriculaRepository,
                               UsuarioRepository usuarioRepository,
                               CursoRepository cursoRepository,
                               AcademicSecurityService securityService,
                               HorarioValidationService horarioValidationService) {
        this.docenteRepository = docenteRepository;
        this.alumnoRepository = alumnoRepository;
        this.seccionRepository = seccionRepository;
        this.asignacionRepository = asignacionRepository;
        this.matriculaRepository = matriculaRepository;
        this.usuarioRepository = usuarioRepository;
        this.cursoRepository = cursoRepository;
        this.securityService = securityService;
        this.horarioValidationService = horarioValidationService;
    }

    // --- DOCENTES ---
    @GetMapping("/docentes")
    public List<Docente> getDocentes() { return docenteRepository.findAll(); }

    @PostMapping("/docentes")
    public ResponseEntity<?> createDocente(@RequestBody Map<String, Object> body) {
        Integer idUsuario = Integer.valueOf(body.get("idUsuario").toString());
        Usuario u = usuarioRepository.findById(idUsuario).orElse(null);
        if (u == null) return ResponseEntity.badRequest().body(Map.of("message", "Usuario no encontrado"));
        if (!"DOCENTE".equals(u.getRol().getNombreRol())) {
            return ResponseEntity.badRequest().body(Map.of("message", "El usuario debe tener rol DOCENTE"));
        }
        if (docenteRepository.findByUsuarioIdUsuario(idUsuario).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "El usuario ya tiene un perfil docente"));
        }

        Docente d = new Docente();
        d.setUsuario(u);
        d.setEspecialidad(body.get("especialidad").toString());
        d.setGradoAcademico(body.get("gradoAcademico").toString());
        d.setTelefono(body.get("telefono") != null ? body.get("telefono").toString() : null);
        return ResponseEntity.ok(docenteRepository.save(d));
    }

    @DeleteMapping("/docentes/{id}")
    public ResponseEntity<Void> deleteDocente(@PathVariable Integer id) {
        if (!docenteRepository.existsById(id)) return ResponseEntity.notFound().build();
        docenteRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // --- ALUMNOS ---
    @GetMapping("/alumnos")
    public List<Alumno> getAlumnos() { return alumnoRepository.findAll(); }

    @PostMapping("/alumnos")
    public ResponseEntity<?> createAlumno(@RequestBody Map<String, Object> body) {
        Integer idUsuario = Integer.valueOf(body.get("idUsuario").toString());
        Usuario u = usuarioRepository.findById(idUsuario).orElse(null);
        if (u == null) return ResponseEntity.badRequest().body(Map.of("message", "Usuario no encontrado"));
        if (!"ALUMNO".equals(u.getRol().getNombreRol())) {
            return ResponseEntity.badRequest().body(Map.of("message", "El usuario debe tener rol ALUMNO"));
        }
        if (alumnoRepository.findByUsuarioIdUsuario(idUsuario).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "El usuario ya tiene un perfil de alumno"));
        }

        Alumno a = new Alumno();
        a.setUsuario(u);
        a.setDniApoderado(body.get("dniApoderado") != null ? body.get("dniApoderado").toString() : null);
        a.setTelefono(body.get("telefono") != null ? body.get("telefono").toString() : null);
        if (body.get("fechaNacimiento") != null && !body.get("fechaNacimiento").toString().isBlank()) {
            a.setFechaNacimiento(LocalDate.parse(body.get("fechaNacimiento").toString()));
        }
        return ResponseEntity.ok(alumnoRepository.save(a));
    }

    @DeleteMapping("/alumnos/{id}")
    public ResponseEntity<Void> deleteAlumno(@PathVariable Integer id) {
        if (!alumnoRepository.existsById(id)) return ResponseEntity.notFound().build();
        alumnoRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // --- SECCIONES ---
    @GetMapping("/secciones")
    public List<Seccion> getSecciones() { return seccionRepository.findAll(); }

    @PostMapping("/secciones")
    public Seccion createSeccion(@RequestBody Seccion seccion) { return seccionRepository.save(seccion); }

    @PutMapping("/secciones/{id}")
    public ResponseEntity<Seccion> updateSeccion(@PathVariable Integer id, @RequestBody Seccion body) {
        return seccionRepository.findById(id).map(s -> {
            s.setNombreSeccion(body.getNombreSeccion());
            s.setPeriodoAcademico(body.getPeriodoAcademico());
            s.setCapacidadMaxima(body.getCapacidadMaxima());
            s.setEstado(body.getEstado());
            return ResponseEntity.ok(seccionRepository.save(s));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/secciones/{id}")
    public ResponseEntity<Void> deleteSeccion(@PathVariable Integer id) {
        if (!seccionRepository.existsById(id)) return ResponseEntity.notFound().build();
        seccionRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // --- ASIGNACIÓN CURSO <-> DOCENTE ---
    @GetMapping("/asignaciones")
    public List<AsignacionCurso> getAsignaciones() { return asignacionRepository.findAll(); }

    @GetMapping("/asignaciones/docente/{idDocente}")
    public ResponseEntity<?> getAsignacionesByDocente(@PathVariable Integer idDocente,
                                                       Authentication authentication) {
        if (!securityService.canAccessDocente(authentication, idDocente)) {
            return ResponseEntity.status(403).body(Map.of("message", "No puedes consultar las asignaciones de otro docente."));
        }
        return ResponseEntity.ok(asignacionRepository.findByDocenteIdDocente(idDocente));
    }

    @PostMapping("/asignaciones")
    public ResponseEntity<?> createAsignacion(@RequestBody Map<String, Integer> body) {
        Integer idDocente = body.get("idDocente");
        Integer idCurso = body.get("idCurso");
        if (asignacionRepository.existsByDocenteIdDocenteAndCursoIdCurso(idDocente, idCurso)) {
            return ResponseEntity.badRequest().body(Map.of("message", "El docente ya está asignado a este curso"));
        }
        Docente d = docenteRepository.findById(idDocente).orElse(null);
        Curso c = cursoRepository.findById(idCurso).orElse(null);
        if (d == null || c == null) return ResponseEntity.notFound().build();

        AsignacionCurso a = new AsignacionCurso();
        a.setDocente(d);
        a.setCurso(c);
        return ResponseEntity.ok(asignacionRepository.save(a));
    }

    @DeleteMapping("/asignaciones/{id}")
    public ResponseEntity<Void> deleteAsignacion(@PathVariable Integer id) {
        if (!asignacionRepository.existsById(id)) return ResponseEntity.notFound().build();
        asignacionRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    // --- MATRÍCULAS (ALUMNO <-> SECCIÓN) ---
    @GetMapping("/matriculas")
    public List<Matricula> getMatriculas(Authentication authentication) {
        if (securityService.isAdmin(authentication)) return matriculaRepository.findAll();
        if (!securityService.isDocente(authentication)) return List.of();

        return securityService.currentDocente(authentication)
                .map(docente -> {
                    List<Integer> idsSecciones = asignacionRepository.findByDocenteIdDocente(docente.getIdDocente())
                            .stream()
                            .filter(asignacion -> Boolean.TRUE.equals(asignacion.getEstado()))
                            .map(asignacion -> asignacion.getCurso().getSeccion().getIdSeccion())
                            .distinct()
                            .toList();
                    if (idsSecciones.isEmpty()) return List.<Matricula>of();
                    return matriculaRepository.findBySeccionIdSeccionIn(idsSecciones);
                })
                .orElse(List.of());
    }

    @GetMapping("/matriculas/alumno/{idAlumno}")
    public ResponseEntity<?> getMatriculasByAlumno(@PathVariable Integer idAlumno,
                                                   Authentication authentication) {
        if (!securityService.canReadAlumno(authentication, idAlumno)) {
            return ResponseEntity.status(403).body(Map.of("message", "No puedes consultar las matrículas de otro alumno."));
        }
        return ResponseEntity.ok(matriculaRepository.findByAlumnoIdAlumno(idAlumno));
    }

    @PostMapping("/matriculas")
    @Transactional
    public ResponseEntity<?> createMatricula(@RequestBody Map<String, Integer> body) {
        Integer idAlumno = body.get("idAlumno");
        Integer idSeccion = body.get("idSeccion");
        if (idAlumno == null || idSeccion == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Alumno y sección son obligatorios"));
        }

        Alumno alumno = alumnoRepository.findByIdWithLock(idAlumno).orElse(null);
        Seccion seccion = seccionRepository.findByIdWithLock(idSeccion).orElse(null);
        if (alumno == null || seccion == null) return ResponseEntity.notFound().build();
        if (!Boolean.TRUE.equals(seccion.getEstado())) {
            return ResponseEntity.badRequest().body(Map.of("message", "La sección está inactiva"));
        }
        if (matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(idAlumno, idSeccion)) {
            return ResponseEntity.badRequest().body(Map.of("message", "El alumno ya está matriculado en esta sección"));
        }

        String periodo = seccion.getPeriodoAcademico();
        long activas = matriculaRepository.countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                idAlumno, periodo, true);
        if (activas >= 5) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", "Límite alcanzado: máximo 5 matrículas activas para el periodo " + periodo + "."));
        }

        long matriculados = matriculaRepository.countBySeccionIdSeccionAndEstado(idSeccion, true);
        if (matriculados >= seccion.getCapacidadMaxima()) {
            return ResponseEntity.badRequest().body(Map.of("message", "La sección alcanzó su capacidad máxima"));
        }
        horarioValidationService.validateMatricula(alumno, seccion, null);

        Matricula matricula = new Matricula();
        matricula.setAlumno(alumno);
        matricula.setSeccion(seccion);
        matricula.setFechaMatricula(LocalDate.now());
        Matricula saved = matriculaRepository.save(matricula);

        String advertencia = activas == 4
                ? "Has alcanzado el máximo de 5 matrículas activas para el periodo " + periodo + "."
                : null;
        Map<String, Object> response = new HashMap<>();
        response.put("matricula", saved);
        response.put("advertencia", advertencia);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/matriculas/{id}")
    @Transactional
    public ResponseEntity<?> updateMatricula(@PathVariable Integer id,
                                             @RequestBody Map<String, Integer> body,
                                             Authentication authentication) {
        if (!securityService.isAdmin(authentication)) {
            return ResponseEntity.status(403).body(Map.of("message", "Solo un administrador puede corregir la matrícula."));
        }
        Integer idSeccion = body.get("idSeccion");
        if (idSeccion == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "La sección destino es obligatoria"));
        }
        Matricula matricula = matriculaRepository.findById(id).orElse(null);
        if (matricula == null) return ResponseEntity.notFound().build();
        if (matricula.getSeccion().getIdSeccion().equals(idSeccion)) {
            return ResponseEntity.ok(Map.of("matricula", matricula, "advertencia", "La matrícula ya está en esa sección."));
        }

        Alumno alumno = alumnoRepository.findByIdWithLock(matricula.getAlumno().getIdAlumno()).orElse(null);
        Seccion destino = seccionRepository.findByIdWithLock(idSeccion).orElse(null);
        if (alumno == null || destino == null) return ResponseEntity.notFound().build();
        if (!Boolean.TRUE.equals(destino.getEstado())) {
            return ResponseEntity.badRequest().body(Map.of("message", "La sección destino está inactiva"));
        }
        if (matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                alumno.getIdAlumno(), idSeccion)) {
            return ResponseEntity.badRequest().body(Map.of("message", "El alumno ya tiene una matrícula en la sección destino"));
        }

        String periodoOrigen = matricula.getSeccion().getPeriodoAcademico();
        if (!periodoOrigen.equals(destino.getPeriodoAcademico())) {
            long activas = matriculaRepository.countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
                    alumno.getIdAlumno(), destino.getPeriodoAcademico(), true);
            if (activas >= 5) {
                return ResponseEntity.badRequest().body(Map.of(
                        "message", "El alumno ya alcanzó el máximo de 5 matrículas activas en ese periodo."));
            }
        }
        long matriculados = matriculaRepository.countBySeccionIdSeccionAndEstado(idSeccion, true);
        if (matriculados >= destino.getCapacidadMaxima()) {
            return ResponseEntity.badRequest().body(Map.of("message", "La sección destino alcanzó su capacidad máxima"));
        }
        horarioValidationService.validateMatricula(alumno, destino, id);

        matricula.setSeccion(destino);
        return ResponseEntity.ok(Map.of("matricula", matriculaRepository.save(matricula)));
    }

    @DeleteMapping("/matriculas/{id}")
    public ResponseEntity<Void> deleteMatricula(@PathVariable Integer id) {
        if (!matriculaRepository.existsById(id)) return ResponseEntity.notFound().build();
        matriculaRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}

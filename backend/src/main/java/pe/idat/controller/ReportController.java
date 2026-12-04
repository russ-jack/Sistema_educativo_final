package pe.idat.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.idat.model.Curso;
import pe.idat.repository.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final UsuarioRepository usuarioRepository;
    private final DocenteRepository docenteRepository;
    private final AlumnoRepository alumnoRepository;
    private final SeccionRepository seccionRepository;
    private final CursoRepository cursoRepository;
    private final MatriculaRepository matriculaRepository;
    private final NotaCursoRepository notaCursoRepository;

    public ReportController(UsuarioRepository usuarioRepository,
                            DocenteRepository docenteRepository,
                            AlumnoRepository alumnoRepository,
                            SeccionRepository seccionRepository,
                            CursoRepository cursoRepository,
                            MatriculaRepository matriculaRepository,
                            NotaCursoRepository notaCursoRepository) {
        this.usuarioRepository = usuarioRepository;
        this.docenteRepository = docenteRepository;
        this.alumnoRepository = alumnoRepository;
        this.seccionRepository = seccionRepository;
        this.cursoRepository = cursoRepository;
        this.matriculaRepository = matriculaRepository;
        this.notaCursoRepository = notaCursoRepository;
    }

    @GetMapping("/summary")
    public Map<String, Object> getSummary() {
        Map<String, Object> summary = new HashMap<>();
        summary.put("totalUsuarios", usuarioRepository.count());
        summary.put("totalAdmins", usuarioRepository.countByRolNombreRol("ADMIN"));
        summary.put("totalDocentes", docenteRepository.count());
        summary.put("totalAlumnos", alumnoRepository.count());
        summary.put("totalSecciones", seccionRepository.count());
        summary.put("totalCursos", cursoRepository.count());
        summary.put("cursosActivos", cursoRepository.countByEstado(true));
        summary.put("totalMatriculas", matriculaRepository.count());
        summary.put("totalNotas", notaCursoRepository.count());

        List<Map<String, Object>> cursosDetalle = cursoRepository.findAll().stream().map((Curso c) -> {
            Map<String, Object> item = new HashMap<>();
            item.put("idCurso", c.getIdCurso());
            item.put("nombre", c.getNombre());
            item.put("seccion", c.getSeccion().getNombreSeccion());
            item.put("periodo", c.getSeccion().getPeriodoAcademico());
            item.put("estado", Boolean.TRUE.equals(c.getEstado()) ? "ACTIVO" : "INACTIVO");
            item.put("capacidadMaxima", c.getSeccion().getCapacidadMaxima());
            item.put("matriculados", matriculaRepository.countBySeccionIdSeccion(c.getSeccion().getIdSeccion()));
            return item;
        }).toList();

        summary.put("cursosDetalle", cursosDetalle);
        return summary;
    }
}

package pe.idat.security;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import pe.idat.model.Alumno;
import pe.idat.model.Curso;
import pe.idat.model.Docente;
import pe.idat.model.Usuario;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.DocenteRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.repository.UsuarioRepository;

import java.util.Optional;

@Service
public class AcademicSecurityService {

    private final UsuarioRepository usuarioRepository;
    private final AlumnoRepository alumnoRepository;
    private final DocenteRepository docenteRepository;
    private final CursoRepository cursoRepository;
    private final MatriculaRepository matriculaRepository;
    private final AsignacionCursoRepository asignacionRepository;

    public AcademicSecurityService(UsuarioRepository usuarioRepository,
                                   AlumnoRepository alumnoRepository,
                                   DocenteRepository docenteRepository,
                                   CursoRepository cursoRepository,
                                   MatriculaRepository matriculaRepository,
                                   AsignacionCursoRepository asignacionRepository) {
        this.usuarioRepository = usuarioRepository;
        this.alumnoRepository = alumnoRepository;
        this.docenteRepository = docenteRepository;
        this.cursoRepository = cursoRepository;
        this.matriculaRepository = matriculaRepository;
        this.asignacionRepository = asignacionRepository;
    }

    public boolean isAdmin(Authentication authentication) {
        return hasRole(authentication, "ADMIN");
    }

    public boolean isDocente(Authentication authentication) {
        return hasRole(authentication, "DOCENTE");
    }

    public boolean isAlumno(Authentication authentication) {
        return hasRole(authentication, "ALUMNO");
    }

    public boolean canReadAlumno(Authentication authentication, Integer idAlumno) {
        if (isAdmin(authentication) || isDocente(authentication)) return true;
        if (!isAlumno(authentication) || idAlumno == null) return false;

        return alumnoRepository.findById(idAlumno)
                .map(alumno -> alumno.getUsuario().getDni().equals(authentication.getName()))
                .orElse(false);
    }

    public boolean canReadCourse(Authentication authentication, Integer idCurso) {
        if (isAdmin(authentication) || isDocente(authentication)) return true;
        if (!isAlumno(authentication) || idCurso == null) return false;

        Optional<Alumno> alumno = currentAlumno(authentication);
        Optional<Curso> curso = cursoRepository.findById(idCurso);
        if (alumno.isEmpty() || curso.isEmpty()) return false;

        return matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccionAndEstado(
                alumno.get().getIdAlumno(), curso.get().getSeccion().getIdSeccion(), true);
    }

    public boolean canManageCourse(Authentication authentication, Integer idCurso) {
        if (isAdmin(authentication)) return true;
        if (!isDocente(authentication) || idCurso == null) return false;

        return currentDocente(authentication)
                .map(docente -> asignacionRepository
                        .existsByDocenteIdDocenteAndCursoIdCursoAndEstado(
                                docente.getIdDocente(), idCurso, true))
                .orElse(false);
    }

    public boolean canAccessDocente(Authentication authentication, Integer idDocente) {
        if (isAdmin(authentication)) return true;
        if (!isDocente(authentication) || idDocente == null) return false;

        return currentDocente(authentication)
                .map(docente -> docente.getIdDocente().equals(idDocente))
                .orElse(false);
    }

    public Optional<Alumno> currentAlumno(Authentication authentication) {
        return currentUsuario(authentication)
                .flatMap(usuario -> alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()));
    }

    public Optional<Docente> currentDocente(Authentication authentication) {
        return currentUsuario(authentication)
                .flatMap(usuario -> docenteRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()));
    }

    public Optional<Usuario> currentUsuario(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) return Optional.empty();
        return usuarioRepository.findByDni(authentication.getName())
                .filter(usuario -> Boolean.TRUE.equals(usuario.getEstado()));
    }

    private boolean hasRole(Authentication authentication, String role) {
        if (authentication == null) return false;
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_" + role));
    }
}

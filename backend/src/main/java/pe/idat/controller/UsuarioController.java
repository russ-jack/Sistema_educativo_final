package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.Alumno;
import pe.idat.model.Docente;
import pe.idat.model.Rol;
import pe.idat.model.Usuario;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.DocenteRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.repository.NotaCursoRepository;
import pe.idat.repository.RolRepository;
import pe.idat.repository.UsuarioRepository;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class UsuarioController {

    private final UsuarioRepository usuarioRepository;
    private final RolRepository rolRepository;
    private final DocenteRepository docenteRepository;
    private final AlumnoRepository alumnoRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final MatriculaRepository matriculaRepository;
    private final NotaCursoRepository notaCursoRepository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioController(UsuarioRepository usuarioRepository,
                             RolRepository rolRepository,
                             DocenteRepository docenteRepository,
                             AlumnoRepository alumnoRepository,
                             AsignacionCursoRepository asignacionRepository,
                             MatriculaRepository matriculaRepository,
                             NotaCursoRepository notaCursoRepository,
                             PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.rolRepository = rolRepository;
        this.docenteRepository = docenteRepository;
        this.alumnoRepository = alumnoRepository;
        this.asignacionRepository = asignacionRepository;
        this.matriculaRepository = matriculaRepository;
        this.notaCursoRepository = notaCursoRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping("/roles")
    public List<Rol> getRoles() {
        return rolRepository.findAll();
    }

    @GetMapping("/users")
    public List<Usuario> getAll() {
        return usuarioRepository.findAll();
    }

    @GetMapping("/users/{id}")
    public ResponseEntity<Usuario> getById(@PathVariable Integer id) {
        return usuarioRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/users")
    @Transactional
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        String dni = requiredText(body, "dni");
        String email = requiredText(body, "email");
        String password = requiredText(body, "password");
        validatePassword(password);
        if (usuarioRepository.existsByDni(dni)) return badRequest("El DNI ya está registrado");
        if (usuarioRepository.existsByEmail(email)) return badRequest("El email ya está registrado");

        Rol rol = resolveRol(body);
        if (rol == null) return badRequest("Rol inválido");

        Usuario usuario = new Usuario();
        usuario.setDni(dni);
        usuario.setNombre(requiredText(body, "nombre"));
        usuario.setApellido(requiredText(body, "apellido"));
        usuario.setEmail(email);
        usuario.setPasswordHash(passwordEncoder.encode(password));
        usuario.setEstado(body.get("estado") == null || Boolean.parseBoolean(body.get("estado").toString()));
        usuario.setRol(rol);

        Usuario saved = usuarioRepository.save(usuario);
        ensureProfile(saved);
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/users/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Integer id, @RequestBody Map<String, Object> body) {
        Usuario usuario = usuarioRepository.findById(id).orElse(null);
        if (usuario == null) return ResponseEntity.notFound().build();

        if (body.get("dni") != null) {
            String dni = requiredText(body, "dni");
            if (!dni.equals(usuario.getDni()) && usuarioRepository.existsByDni(dni)) {
                return badRequest("El DNI ya está registrado");
            }
            usuario.setDni(dni);
        }
        if (body.get("nombre") != null) usuario.setNombre(requiredText(body, "nombre"));
        if (body.get("apellido") != null) usuario.setApellido(requiredText(body, "apellido"));
        if (body.get("email") != null) {
            String email = requiredText(body, "email");
            if (!email.equals(usuario.getEmail()) && usuarioRepository.existsByEmail(email)) {
                return badRequest("El email ya está registrado");
            }
            usuario.setEmail(email);
        }
        if (body.get("estado") != null) {
            usuario.setEstado(Boolean.parseBoolean(body.get("estado").toString()));
        }

        Rol nuevoRol = usuario.getRol();
        if (hasRoleData(body)) {
            nuevoRol = resolveRol(body);
            if (nuevoRol == null) return badRequest("Rol inválido");
        }
        if (!nuevoRol.getIdRol().equals(usuario.getRol().getIdRol())) {
            String roleChangeError = validateRoleChange(usuario);
            if (roleChangeError != null) return badRequest(roleChangeError);
            removeCurrentProfile(usuario);
            usuario.setRol(nuevoRol);
        }

        Object password = body.get("password");
        if (password != null && !password.toString().isBlank()
                && !"DEFAULT_PASSWORD".equals(password.toString())) {
            validatePassword(password.toString());
            usuario.setPasswordHash(passwordEncoder.encode(password.toString()));
        }

        Usuario saved = usuarioRepository.save(usuario);
        ensureProfile(saved);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<Void> delete(@PathVariable Integer id) {
        if (usuarioRepository.existsById(id)) {
            usuarioRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    @GetMapping("/users/check-dni/{dni}")
    public ResponseEntity<Boolean> checkDni(@PathVariable String dni) {
        return ResponseEntity.ok(usuarioRepository.existsByDni(dni));
    }

    @GetMapping("/users/check-correo/{email}")
    public ResponseEntity<Boolean> checkEmail(@PathVariable String email) {
        return ResponseEntity.ok(usuarioRepository.existsByEmail(email));
    }

    private void ensureProfile(Usuario usuario) {
        String rol = usuario.getRol().getNombreRol();
        if ("DOCENTE".equals(rol)) {
            docenteRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseGet(() -> {
                Docente docente = new Docente();
                docente.setUsuario(usuario);
                docente.setEspecialidad("Por asignar");
                docente.setGradoAcademico("Por asignar");
                return docenteRepository.save(docente);
            });
        } else if ("ALUMNO".equals(rol)) {
            alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseGet(() -> {
                Alumno alumno = new Alumno();
                alumno.setUsuario(usuario);
                return alumnoRepository.save(alumno);
            });
        }
    }

    private String validateRoleChange(Usuario usuario) {
        String rolActual = usuario.getRol().getNombreRol();
        if ("DOCENTE".equals(rolActual)) {
            boolean tieneCursos = docenteRepository.findByUsuarioIdUsuario(usuario.getIdUsuario())
                    .map(docente -> !asignacionRepository.findByDocenteIdDocente(docente.getIdDocente()).isEmpty())
                    .orElse(false);
            if (tieneCursos) return "No se puede cambiar el rol de un docente con cursos asignados.";
        }
        if ("ALUMNO".equals(rolActual)) {
            boolean tieneHistorial = alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario())
                    .map(alumno -> !matriculaRepository.findByAlumnoIdAlumno(alumno.getIdAlumno()).isEmpty()
                            || !notaCursoRepository.findByAlumnoIdAlumno(alumno.getIdAlumno()).isEmpty())
                    .orElse(false);
            if (tieneHistorial) return "No se puede cambiar el rol de un alumno con matrículas o notas registradas.";
        }
        return null;
    }

    private void removeCurrentProfile(Usuario usuario) {
        docenteRepository.findByUsuarioIdUsuario(usuario.getIdUsuario())
                .ifPresent(docenteRepository::delete);
        alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario())
                .ifPresent(alumnoRepository::delete);
    }

    private boolean hasRoleData(Map<String, Object> body) {
        return body.get("idRol") != null || body.get("nombreRol") != null;
    }

    private Rol resolveRol(Map<String, Object> body) {
        if (body.get("idRol") != null) {
            return rolRepository.findById(Integer.valueOf(body.get("idRol").toString())).orElse(null);
        }
        if (body.get("nombreRol") != null) {
            return rolRepository.findByNombreRol(body.get("nombreRol").toString()).orElse(null);
        }
        return rolRepository.findByNombreRol("ALUMNO").orElse(null);
    }

    private String requiredText(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null || value.toString().isBlank()) {
            throw new IllegalArgumentException("El campo " + field + " es obligatorio.");
        }
        return value.toString().trim();
    }

    private void validatePassword(String password) {
        if (password.length() < 6) {
            throw new IllegalArgumentException("La contraseña debe tener al menos 6 caracteres.");
        }
    }

    private ResponseEntity<Map<String, String>> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }
}

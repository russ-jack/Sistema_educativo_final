package pe.idat.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.Alumno;
import pe.idat.model.Rol;
import pe.idat.model.Usuario;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.DocenteRepository;
import pe.idat.repository.RolRepository;
import pe.idat.repository.UsuarioRepository;
import pe.idat.security.JwtUtil;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String ROL_REGISTRO_PUBLICO = "ALUMNO";

    private final UsuarioRepository usuarioRepository;
    private final DocenteRepository docenteRepository;
    private final AlumnoRepository alumnoRepository;
    private final RolRepository rolRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthController(UsuarioRepository usuarioRepository,
                          DocenteRepository docenteRepository,
                          AlumnoRepository alumnoRepository,
                          RolRepository rolRepository,
                          PasswordEncoder passwordEncoder,
                          JwtUtil jwtUtil) {
        this.usuarioRepository = usuarioRepository;
        this.docenteRepository = docenteRepository;
        this.alumnoRepository = alumnoRepository;
        this.rolRepository = rolRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> request) {
        String dni = clean(request.get("dni"));
        String contrasena = request.get("contrasena");
        if (dni.isBlank() || contrasena == null || contrasena.isBlank()) {
            return badRequest("DNI y contraseña son obligatorios");
        }

        Usuario usuario = usuarioRepository.findByDni(dni).orElse(null);
        if (usuario == null || !passwordEncoder.matches(contrasena, usuario.getPasswordHash())) {
            return ResponseEntity.status(401).body(Map.of("message", "Credenciales incorrectas"));
        }

        if (Boolean.FALSE.equals(usuario.getEstado())) {
            return ResponseEntity.status(403).body(Map.of("message", "Usuario inactivo. Contacte al administrador."));
        }

        return ResponseEntity.ok(authResponse(usuario));
    }

    /**
     * Registro público de estudiantes. Siempre crea el rol ALUMNO y su perfil
     * de alumno: los docentes y administradores solo los crea un administrador.
     */
    @PostMapping("/registro")
    @Transactional
    public ResponseEntity<?> registro(@RequestBody Map<String, String> request) {
        String dni = clean(request.get("dni"));
        String nombre = clean(request.get("nombre"));
        String apellido = clean(request.get("apellido"));
        String email = clean(request.get("email")).toLowerCase();
        String contrasena = request.get("contrasena") == null ? "" : request.get("contrasena");

        if (!dni.matches("\\d{8}")) {
            return badRequest("El DNI debe tener exactamente 8 dígitos numéricos.");
        }
        if (nombre.isBlank() || apellido.isBlank()) {
            return badRequest("El nombre y el apellido son obligatorios.");
        }
        if (nombre.length() > 100 || apellido.length() > 100) {
            return badRequest("El nombre y el apellido no pueden superar los 100 caracteres.");
        }
        if (email.length() > 150 || !email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            return badRequest("Ingresa un correo electrónico válido.");
        }
        if (contrasena.length() < 6 || contrasena.length() > 72) {
            return badRequest("La contraseña debe tener entre 6 y 72 caracteres.");
        }
        if (usuarioRepository.existsByDni(dni)) {
            return conflict("El DNI ya está registrado. Inicia sesión o contacta al administrador.");
        }
        if (usuarioRepository.existsByEmail(email)) {
            return conflict("El correo ya está registrado. Inicia sesión o usa otro correo.");
        }

        Rol rol = rolRepository.findByNombreRol(ROL_REGISTRO_PUBLICO).orElse(null);
        if (rol == null) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "No está configurado el rol de alumno. Contacta al administrador."));
        }

        Usuario usuario = new Usuario();
        usuario.setDni(dni);
        usuario.setNombre(nombre);
        usuario.setApellido(apellido);
        usuario.setEmail(email);
        usuario.setPasswordHash(passwordEncoder.encode(contrasena));
        usuario.setRol(rol);
        usuario.setEstado(true);
        usuario = usuarioRepository.save(usuario);

        Alumno alumno = new Alumno();
        alumno.setUsuario(usuario);
        alumnoRepository.save(alumno);

        return ResponseEntity.status(HttpStatus.CREATED).body(authResponse(usuario));
    }

    private Map<String, Object> authResponse(Usuario usuario) {
        String token = jwtUtil.generateToken(usuario);
        Map<String, Object> response = new HashMap<>();
        response.put("token", token);
        response.put("idUsuario", usuario.getIdUsuario());
        response.put("dni", usuario.getDni());
        response.put("nombre", usuario.getNombre());
        response.put("apellido", usuario.getApellido());
        response.put("email", usuario.getEmail());
        response.put("rol", usuario.getRol().getNombreRol());

        docenteRepository.findByUsuarioIdUsuario(usuario.getIdUsuario())
                .ifPresent(d -> response.put("idDocente", d.getIdDocente()));
        alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario())
                .ifPresent(a -> response.put("idAlumno", a.getIdAlumno()));
        return response;
    }

    private String clean(String value) {
        return value == null ? "" : value.trim();
    }

    private ResponseEntity<Map<String, String>> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    private ResponseEntity<Map<String, String>> conflict(String message) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", message));
    }
}

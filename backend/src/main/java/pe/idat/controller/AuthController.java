package pe.idat.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import pe.idat.model.Usuario;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.DocenteRepository;
import pe.idat.repository.UsuarioRepository;
import pe.idat.security.JwtUtil;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UsuarioRepository usuarioRepository;
    private final DocenteRepository docenteRepository;
    private final AlumnoRepository alumnoRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthController(UsuarioRepository usuarioRepository,
                          DocenteRepository docenteRepository,
                          AlumnoRepository alumnoRepository,
                          PasswordEncoder passwordEncoder,
                          JwtUtil jwtUtil) {
        this.usuarioRepository = usuarioRepository;
        this.docenteRepository = docenteRepository;
        this.alumnoRepository = alumnoRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> request) {
        String dni = request.get("dni");
        String contrasena = request.get("contrasena");
        if (dni == null || dni.isBlank() || contrasena == null || contrasena.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "DNI y contraseña son obligatorios"));
        }

        Usuario usuario = usuarioRepository.findByDni(dni).orElse(null);
        if (usuario == null || !passwordEncoder.matches(contrasena, usuario.getPasswordHash())) {
            return ResponseEntity.status(401).body(Map.of("message", "Credenciales incorrectas"));
        }

        if (Boolean.FALSE.equals(usuario.getEstado())) {
            return ResponseEntity.status(403).body(Map.of("message", "Usuario inactivo. Contacte al administrador."));
        }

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

        return ResponseEntity.ok(response);
    }
}

package pe.idat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import pe.idat.model.Alumno;
import pe.idat.model.Usuario;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.UsuarioRepository;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuthRegistroIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private AlumnoRepository alumnoRepository;

    @Test
    void registroPublicoCreaAlumnoYPermiteIniciarSesion() throws Exception {
        MvcResult resultado = mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"44444444","nombre":"Lucía","apellido":"Ramírez",
                                "email":"LUCIA.RAMIREZ@IDAT.EDU.PE","contrasena":"clave123"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rol").value("ALUMNO"))
                .andExpect(jsonPath("$.dni").value("44444444"))
                .andExpect(jsonPath("$.email").value("lucia.ramirez@idat.edu.pe"))
                .andExpect(jsonPath("$.idAlumno").isNumber())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        Usuario usuario = usuarioRepository.findByDni("44444444").orElseThrow();
        assertEquals("ALUMNO", usuario.getRol().getNombreRol());
        assertTrue(usuario.getEstado());
        Alumno alumno = alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseThrow();
        assertNotNull(alumno.getIdAlumno());

        String token = token(resultado);
        mockMvc.perform(get("/api/oferta-academica").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dni\":\"44444444\",\"contrasena\":\"clave123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value("ALUMNO"));
    }

    @Test
    void registroIgnoraCualquierRolEnviadoPorElCliente() throws Exception {
        mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"55555555","nombre":"Rol","apellido":"Malicioso",
                                "email":"rol.malicioso@idat.edu.pe","contrasena":"clave123",
                                "rol":"ADMIN","idRol":1}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.rol").value("ALUMNO"));

        Usuario usuario = usuarioRepository.findByDni("55555555").orElseThrow();
        assertEquals("ALUMNO", usuario.getRol().getNombreRol());
    }

    @Test
    void registroRechazaDniOEmailDuplicados() throws Exception {
        mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"22222222","nombre":"Duplicado","apellido":"Dni",
                                "email":"dni.duplicado@idat.edu.pe","contrasena":"clave123"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "El DNI ya está registrado. Inicia sesión o contacta al administrador."));

        mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"66666666","nombre":"Duplicado","apellido":"Email",
                                "email":"RTAPIA@IDAT.EDU.PE","contrasena":"clave123"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "El correo ya está registrado. Inicia sesión o usa otro correo."));
    }

    @Test
    void registroValidaDniEmailYContrasena() throws Exception {
        mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"12AB","nombre":"Ana","apellido":"Prueba",
                                "email":"ana@idat.edu.pe","contrasena":"clave123"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"77777777","nombre":"Ana","apellido":"Prueba",
                                "email":"correo-invalido","contrasena":"clave123"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/auth/registro")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dni":"77777777","nombre":"Ana","apellido":"Prueba",
                                "email":"ana@idat.edu.pe","contrasena":"123"}
                                """))
                .andExpect(status().isBadRequest());
    }

    private String token(MvcResult resultado) throws Exception {
        String body = resultado.getResponse().getContentAsString();
        String marker = "\"token\":\"";
        int start = body.indexOf(marker) + marker.length();
        return body.substring(start, body.indexOf('"', start));
    }
}

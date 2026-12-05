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
import pe.idat.model.Curso;
import pe.idat.model.Docente;
import pe.idat.model.Seccion;
import pe.idat.model.Usuario;
import pe.idat.repository.AlumnoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.DocenteRepository;
import pe.idat.repository.NotaCursoRepository;
import pe.idat.repository.SeccionRepository;
import pe.idat.repository.UsuarioRepository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AcademicoIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private AlumnoRepository alumnoRepository;

    @Autowired
    private DocenteRepository docenteRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private NotaCursoRepository notaCursoRepository;

    @Autowired
    private SeccionRepository seccionRepository;

    @Test
    void loginEmiteJwtYPermiteConsultarCursos() throws Exception {
        String token = login("00000000", "admin123");

        mockMvc.perform(get("/api/courses")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void alumnoSoloConsultaCursosDeSusSeccionesMatriculadas() throws Exception {
        String token = login("22222222", "est123");

        mockMvc.perform(get("/api/courses")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void alumnoPuedeConsultarSusNotasPeroNoLasDeOtroAlumno() throws Exception {
        String token = login("22222222", "est123");
        Alumno propio = alumno("rtapia@idat.edu.pe");
        Alumno otro = alumno("mquispe@idat.edu.pe");

        mockMvc.perform(get("/api/notas/alumno/{id}", propio.getIdAlumno())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/notas/alumno/{id}", otro.getIdAlumno())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isForbidden());
    }

    @Test
    void docenteNoPuedeCalificarUnCursoNoAsignado() throws Exception {
        String token = login("11111111", "profe123");
        Seccion seccion = new Seccion();
        seccion.setNombreSeccion("Sección sin docente");
        seccion.setPeriodoAcademico("2026-II");
        seccion.setCapacidadMaxima(20);
        seccion.setEstado(true);
        seccion = seccionRepository.save(seccion);

        Curso cursoNoAsignado = new Curso();
        cursoNoAsignado.setSeccion(seccion);
        cursoNoAsignado.setNombre("Curso sin docente asignado");
        cursoNoAsignado.setDescripcion("Curso de prueba para validar permisos por asignación.");
        cursoNoAsignado.setEstado(true);
        cursoNoAsignado = cursoRepository.save(cursoNoAsignado);
        Alumno alumno = alumno("rtapia@idat.edu.pe");

        mockMvc.perform(post("/api/notas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(notaJson(cursoNoAsignado, alumno, "Evaluación Final", "18", "40")))
                .andExpect(status().isForbidden());
    }

    @Test
    void rechazaCalificacionFueraDelRango() throws Exception {
        String token = login("11111111", "profe123");
        Curso curso = curso("Desarrollo de Interfaces 3");
        Alumno alumno = alumno("rtapia@idat.edu.pe");

        mockMvc.perform(post("/api/notas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(notaJson(curso, alumno, "Evaluación Final", "21", "40")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rechazaPonderacionAcumuladaMayorQueCien() throws Exception {
        String token = login("11111111", "profe123");
        Curso curso = curso("Desarrollo de Interfaces 3");
        Alumno alumno = alumno("rtapia@idat.edu.pe");

        mockMvc.perform(post("/api/notas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(notaJson(curso, alumno, "Evaluación Final", "18", "50")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void permiteTerceraNotaYRechazaLaCuarta() throws Exception {
        String token = login("11111111", "profe123");
        Curso curso = curso("Desarrollo de Interfaces 3");
        Alumno alumno = alumno("rtapia@idat.edu.pe");

        mockMvc.perform(post("/api/notas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(notaJson(curso, alumno, "Evaluación Final", "16", "40")))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/notas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(notaJson(curso, alumno, "Evaluación Sustitutoria", "15", "20")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Límite alcanzado: máximo 3 evaluaciones por alumno y curso."));

        assertEquals(3, notaCursoRepository.countByCursoIdCursoAndAlumnoIdAlumno(
                curso.getIdCurso(), alumno.getIdAlumno()));
    }

    @Test
    void calculaPromedioPonderadoNormalizado() throws Exception {
        String token = login("11111111", "profe123");
        Curso curso = curso("Desarrollo de Interfaces 3");
        Alumno alumno = alumno("rtapia@idat.edu.pe");

        mockMvc.perform(get("/api/notas/promedio")
                        .param("idCurso", curso.getIdCurso().toString())
                        .param("idAlumno", alumno.getIdAlumno().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cantidadEvaluaciones").value(2))
                .andExpect(jsonPath("$.promedioPonderado").value(17.5));
    }

    @Test
    void crearAlumnoTambienCreaSuPerfil() throws Exception {
        String token = login("00000000", "admin123");
        Integer idRolAlumno = usuarioRepository.findByDni("22222222").orElseThrow().getRol().getIdRol();

        MvcResult result = mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "dni": "99999999",
                                  "nombre": "Alumna",
                                  "apellido": "De Prueba",
                                  "email": "alumna.prueba@idat.edu.pe",
                                  "password": "prueba123",
                                  "idRol": %d,
                                  "estado": true
                                }
                                """.formatted(idRolAlumno)))
                .andExpect(status().isOk())
                .andReturn();

        Integer idUsuario = integerField(result, "idUsuario");
        assertTrue(alumnoRepository.findByUsuarioIdUsuario(idUsuario).isPresent());
    }

    @Test
    void actualizarUsuarioConservaRolSiNoSeEnviaYActualizaDni() throws Exception {
        String token = login("00000000", "admin123");
        Usuario docente = usuarioRepository.findByDni("11111111").orElseThrow();

        mockMvc.perform(put("/api/users/{id}", docente.getIdUsuario())
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dni\":\"11111112\"}"))
                .andExpect(status().isOk());

        Usuario actualizado = usuarioRepository.findById(docente.getIdUsuario()).orElseThrow();
        assertEquals("11111112", actualizado.getDni());
        assertEquals("DOCENTE", actualizado.getRol().getNombreRol());
    }

    @Test
    void actualizarCursoRechazaUnaSeccionInexistente() throws Exception {
        String token = login("00000000", "admin123");
        Curso curso = curso("Desarrollo de Interfaces 3");

        mockMvc.perform(put("/api/courses/{id}", curso.getIdCurso())
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idSeccion\":999999}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void tokenDeUsuarioDesactivadoDejaDeSerValido() throws Exception {
        String tokenDocente = login("11111111", "profe123");
        String tokenAdmin = login("00000000", "admin123");
        Usuario docente = usuarioRepository.findByDni("11111111").orElseThrow();

        mockMvc.perform(put("/api/users/{id}", docente.getIdUsuario())
                        .header("Authorization", bearer(tokenAdmin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":false}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/courses")
                        .header("Authorization", bearer(tokenDocente)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void noPermiteRegistrarNotaSinMatriculaActiva() throws Exception {
        String token = login("00000000", "admin123");
        Curso curso = curso("Base de Datos Avanzadas");
        Alumno alumno = alumno("rtapia@idat.edu.pe");

        mockMvc.perform(post("/api/notas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(notaJson(curso, alumno, "Evaluación Final", "18", "40")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void matriculaRespetaCapacidadMaximaDeLaSeccion() throws Exception {
        String token = login("00000000", "admin123");
        Curso cursoSeccion2 = curso("Base de Datos Avanzadas");
        Integer idSeccion = cursoSeccion2.getSeccion().getIdSeccion();
        Alumno primerAlumno = alumno("rtapia@idat.edu.pe");
        Alumno segundoAlumno = alumno("mquispe@idat.edu.pe");
        cursoSeccion2.getSeccion().setCapacidadMaxima(1);

        mockMvc.perform(post("/api/matriculas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idAlumno\":%d,\"idSeccion\":%d}".formatted(
                                primerAlumno.getIdAlumno(), idSeccion)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/matriculas")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idAlumno\":%d,\"idSeccion\":%d}".formatted(
                                segundoAlumno.getIdAlumno(), idSeccion)))
                .andExpect(status().isBadRequest());
    }

    private String login(String dni, String contrasena) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dni\":\"%s\",\"contrasena\":\"%s\"}".formatted(dni, contrasena)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString())
                .andReturn();
        return stringField(result, "token");
    }

    private String notaJson(Curso curso, Alumno alumno, String nombre, String calificacion, String ponderacion) {
        return """
                {
                  "idCurso": %d,
                  "idAlumno": %d,
                  "nombreEvaluacion": "%s",
                  "calificacion": %s,
                  "ponderacion": %s
                }
                """.formatted(curso.getIdCurso(), alumno.getIdAlumno(), nombre, calificacion, ponderacion);
    }

    private Curso curso(String nombre) {
        return cursoRepository.findAll().stream()
                .filter(c -> c.getNombre().equals(nombre))
                .findFirst()
                .orElseThrow();
    }

    private Alumno alumno(String email) {
        Usuario usuario = usuarioRepository.findAll().stream()
                .filter(u -> u.getEmail().equals(email))
                .findFirst()
                .orElseThrow();
        return alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseThrow();
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private String stringField(MvcResult result, String field) throws Exception {
        String body = result.getResponse().getContentAsString();
        String marker = "\"" + field + "\":\"";
        int start = body.indexOf(marker);
        if (start < 0) throw new AssertionError("Campo no encontrado: " + field);
        start += marker.length();
        int end = body.indexOf('"', start);
        return body.substring(start, end);
    }

    private Integer integerField(MvcResult result, String field) throws Exception {
        String body = result.getResponse().getContentAsString();
        String marker = "\"" + field + "\":";
        int start = body.indexOf(marker);
        if (start < 0) throw new AssertionError("Campo no encontrado: " + field);
        start += marker.length();
        int end = start;
        while (end < body.length() && Character.isDigit(body.charAt(end))) end++;
        return Integer.valueOf(body.substring(start, end));
    }
}

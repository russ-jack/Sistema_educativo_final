package pe.idat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import pe.idat.model.*;
import pe.idat.repository.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = "spring.datasource.url=jdbc:h2:mem:solicitudes_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE")
@Transactional
class SolicitudesIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private AlumnoRepository alumnoRepository;
    @Autowired private SeccionRepository seccionRepository;
    @Autowired private CursoRepository cursoRepository;
    @Autowired private MatriculaRepository matriculaRepository;
    @Autowired private HorarioCursoRepository horarioRepository;
    @Autowired private SolicitudRepository solicitudRepository;
    @Autowired private AsignacionCursoRepository asignacionRepository;
    @Autowired private DocenteRepository docenteRepository;
    @Autowired private NotaCursoRepository notaRepository;

    @Test
    void quintaMatriculaAdvierteYSextaSeRechaza() throws Exception {
        String token = login("00000000", "admin123");
        Alumno alumno = alumno("rtapia@idat.edu.pe");
        Seccion segunda = seccionRepository.findAll().stream()
                .filter(s -> s.getNombreSeccion().startsWith("4to Ciclo")).findFirst().orElseThrow();

        postMatricula(token, alumno, segunda).andExpect(status().isOk());
        for (int numero = 3; numero <= 5; numero++) {
            Seccion seccion = nuevaSeccion(numero);
            MvcResult resultado = postMatricula(token, alumno, seccion).andExpect(status().isOk()).andReturn();
            if (numero == 5) {
                String body = resultado.getResponse().getContentAsString();
                assertTrue(body.contains("Has alcanzado el máximo de 5 matrículas activas"));
            }
        }

        Seccion sexta = nuevaSeccion(6);
        postMatricula(token, alumno, sexta)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Límite alcanzado: máximo 5 matrículas activas para el periodo 2026-II."));
    }

    @Test
    void validaChoquesPorSeccionDocenteYAula() throws Exception {
        String admin = login("00000000", "admin123");
        Curso curso1 = curso("Desarrollo de Interfaces 3");
        Curso curso2 = curso("Arquitectura de Servicios Web");
        Curso curso3 = curso("Base de Datos Avanzadas");

        postHorario(admin, curso2, "LUNES", "18:30", "19:30", "A999")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El horario se cruza con otro curso de la misma sección."));

        Docente docente = docenteRepository.findAll().get(0);
        if (!asignacionRepository.existsByDocenteIdDocenteAndCursoIdCurso(
                docente.getIdDocente(), curso3.getIdCurso())) {
            AsignacionCurso asignacion = new AsignacionCurso();
            asignacion.setDocente(docente);
            asignacion.setCurso(curso3);
            asignacionRepository.save(asignacion);
        }
        postHorario(admin, curso3, "LUNES", "18:30", "19:30", "A999")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El docente ya tiene un curso asignado en ese horario."));

        Seccion seccion = nuevaSeccion(99);
        Curso cursoAula = new Curso();
        cursoAula.setSeccion(seccion);
        cursoAula.setNombre("Curso para choque de aula");
        cursoAula.setEstado(true);
        cursoAula = cursoRepository.save(cursoAula);
        postHorario(admin, cursoAula, "MIERCOLES", "18:30", "19:30", "B201")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El aula ya está ocupada en ese horario."));

        assertTrue(curso1.getIdCurso() > 0);
    }

    @Test
    void docenteSolicitaHorarioYSoloAdminLoAprueba() throws Exception {
        String docente = login("11111111", "profe123");
        Curso curso = curso("Desarrollo de Interfaces 3");
        MvcResult creada = mockMvc.perform(post("/api/solicitudes")
                        .header("Authorization", bearer(docente))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"CAMBIO_HORARIO","idCurso":%d,"diaSemana":"VIERNES",
                                "horaInicio":"20:00","horaFin":"22:00","aula":"A105","motivo":"Cambio de disponibilidad"}
                                """.formatted(curso.getIdCurso())))
                .andExpect(status().isOk()).andReturn();
        Integer idSolicitud = integerField(creada, "idSolicitud");

        revisar(docente, idSolicitud, "APROBADA").andExpect(status().isForbidden());
        assertEquals(3, horarioRepository.count());

        String admin = login("00000000", "admin123");
        revisar(admin, idSolicitud, "APROBADA")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADA"));
        assertEquals(4, horarioRepository.count());
        revisar(admin, idSolicitud, "APROBADA").andExpect(status().isBadRequest());
    }

    @Test
    void alumnoRectificaCursoYDocenteAsignadoLoAprueba() throws Exception {
        String alumnoToken = login("74859612", "est123");
        Alumno alumno = alumno("mquispe@idat.edu.pe");
        Matricula matricula = matriculaRepository.findByAlumnoIdAlumno(alumno.getIdAlumno()).get(0);
        Curso destino = curso("Base de Datos Avanzadas");

        MvcResult creada = mockMvc.perform(post("/api/solicitudes")
                        .header("Authorization", bearer(alumnoToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"RECTIFICACION_CURSO","idMatricula":%d,"idCursoDestino":%d,
                                "motivo":"Me equivoqué de curso al matricularme"}
                                """.formatted(matricula.getIdMatricula(), destino.getIdCurso())))
                .andExpect(status().isOk()).andReturn();
        Integer idSolicitud = integerField(creada, "idSolicitud");

        String otroAlumno = login("22222222", "est123");
        mockMvc.perform(post("/api/solicitudes")
                        .header("Authorization", bearer(otroAlumno))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"RECTIFICACION_CURSO","idMatricula":%d,"idCursoDestino":%d,"motivo":"No es mi matrícula"}
                                """.formatted(matricula.getIdMatricula(), destino.getIdCurso())))
                .andExpect(status().isForbidden());

        String docente = login("11111111", "profe123");
        revisar(docente, idSolicitud, "APROBADA")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADA"));
        Matricula actualizada = matriculaRepository.findById(matricula.getIdMatricula()).orElseThrow();
        assertEquals(destino.getSeccion().getIdSeccion(), actualizada.getSeccion().getIdSeccion());
    }

    @Test
    void alumnoSolicitaMatriculaYElDocenteDeLaSeccionLaAprueba() throws Exception {
        String alumnoToken = login("22222222", "est123");
        Alumno alumno = alumno("rtapia@idat.edu.pe");
        Seccion seccion = seccionRepository.findAll().stream()
                .filter(s -> s.getNombreSeccion().startsWith("4to Ciclo"))
                .findFirst().orElseThrow();

        MvcResult creada = mockMvc.perform(post("/api/solicitudes")
                        .header("Authorization", bearer(alumnoToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"MATRICULA","idSeccion":%d,
                                "motivo":"Deseo matricularme en la sección de cuarto ciclo"}
                                """.formatted(seccion.getIdSeccion())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tipo").value("MATRICULA"))
                .andExpect(jsonPath("$.estado").value("PENDIENTE"))
                .andReturn();
        Integer idSolicitud = integerField(creada, "idSolicitud");
        assertFalse(matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                alumno.getIdAlumno(), seccion.getIdSeccion()));

        mockMvc.perform(post("/api/solicitudes")
                        .header("Authorization", bearer(alumnoToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"MATRICULA","idSeccion":%d,"motivo":"Solicitud duplicada"}
                                """.formatted(seccion.getIdSeccion())))
                .andExpect(status().isBadRequest());

        revisar(alumnoToken, idSolicitud, "APROBADA").andExpect(status().isForbidden());

        String docenteToken = login("11111111", "profe123");
        mockMvc.perform(get("/api/mi-clase").header("Authorization", bearer(docenteToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPendientes").value(1));

        revisar(docenteToken, idSolicitud, "APROBADA")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADA"));
        assertTrue(matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                alumno.getIdAlumno(), seccion.getIdSeccion()));

        mockMvc.perform(get("/api/mi-clase").header("Authorization", bearer(docenteToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPendientes").value(0))
                .andExpect(jsonPath("$.totalAlumnos").value(3));
    }

    @Test
    void sextaMatriculaPorSolicitudSeBloqueaConMensajeClaro() throws Exception {
        String alumnoToken = login("22222222", "est123");
        Alumno alumno = alumno("rtapia@idat.edu.pe");
        String admin = login("00000000", "admin123");
        for (int numero = 1; numero <= 4; numero++) {
            postMatricula(admin, alumno, nuevaSeccion(300 + numero)).andExpect(status().isOk());
        }

        Seccion sexta = nuevaSeccion(399);
        mockMvc.perform(post("/api/solicitudes")
                        .header("Authorization", bearer(alumnoToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"MATRICULA","idSeccion":%d,"motivo":"Quiero una sexta matrícula"}
                                """.formatted(sexta.getIdSeccion())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Límite alcanzado: máximo 5 matrículas activas para el periodo 2026-II."));
    }

    @Test
    void docenteSoloListaNotasDeSusCursosAsignados() throws Exception {
        Alumno alumno = alumno("rtapia@idat.edu.pe");
        Seccion seccion = nuevaSeccion(400);
        Curso curso = new Curso();
        curso.setSeccion(seccion);
        curso.setNombre("Curso sin docente asignado");
        curso.setDescripcion("Curso de prueba para validar el alcance de las notas.");
        curso.setEstado(true);
        curso = cursoRepository.save(curso);

        NotaCurso nota = new NotaCurso();
        nota.setCurso(curso);
        nota.setAlumno(alumno);
        nota.setNombreEvaluacion("Evaluación de prueba");
        nota.setCalificacion(new java.math.BigDecimal("15.00"));
        nota.setPonderacion(new java.math.BigDecimal("20.00"));
        notaRepository.save(nota);

        String docente = login("11111111", "profe123");
        MvcResult resultado = mockMvc.perform(get("/api/notas").header("Authorization", bearer(docente)))
                .andExpect(status().isOk())
                .andReturn();
        String body = resultado.getResponse().getContentAsString();
        assertFalse(body.contains("Curso sin docente asignado"));
        assertTrue(body.contains("Desarrollo de Interfaces 3"));

        String admin = login("00000000", "admin123");
        mockMvc.perform(get("/api/notas").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));
    }

    private org.springframework.test.web.servlet.ResultActions postMatricula(
            String token, Alumno alumno, Seccion seccion) throws Exception {
        return mockMvc.perform(post("/api/matriculas")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"idAlumno\":%d,\"idSeccion\":%d}".formatted(
                        alumno.getIdAlumno(), seccion.getIdSeccion())));
    }

    private org.springframework.test.web.servlet.ResultActions postHorario(
            String token, Curso curso, String dia, String inicio, String fin, String aula) throws Exception {
        return mockMvc.perform(post("/api/horarios")
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"idCurso":%d,"diaSemana":"%s","horaInicio":"%s","horaFin":"%s","aula":"%s"}
                        """.formatted(curso.getIdCurso(), dia, inicio, fin, aula)));
    }

    private org.springframework.test.web.servlet.ResultActions revisar(
            String token, Integer idSolicitud, String decision) throws Exception {
        return mockMvc.perform(put("/api/solicitudes/{id}/revision", idSolicitud)
                .header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"" + decision + "\",\"comentarioRevision\":\"Revisión de prueba\"}"));
    }

    private Seccion nuevaSeccion(int numero) {
        Seccion seccion = new Seccion();
        seccion.setNombreSeccion("Sección E2E " + numero);
        seccion.setPeriodoAcademico("2026-II");
        seccion.setCapacidadMaxima(30);
        seccion.setEstado(true);
        return seccionRepository.save(seccion);
    }

    private Curso curso(String nombre) {
        return cursoRepository.findAll().stream().filter(c -> c.getNombre().equals(nombre)).findFirst().orElseThrow();
    }

    private Alumno alumno(String email) {
        Usuario usuario = usuarioRepository.findAll().stream().filter(u -> u.getEmail().equals(email)).findFirst().orElseThrow();
        return alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseThrow();
    }

    private String login(String dni, String contrasena) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dni\":\"%s\",\"contrasena\":\"%s\"}".formatted(dni, contrasena)))
                .andExpect(status().isOk()).andReturn();
        String body = result.getResponse().getContentAsString();
        String marker = "\"token\":\"";
        int start = body.indexOf(marker) + marker.length();
        return body.substring(start, body.indexOf('"', start));
    }

    private Integer integerField(MvcResult result, String field) throws Exception {
        String body = result.getResponse().getContentAsString();
        String marker = "\"" + field + "\":";
        int start = body.indexOf(marker) + marker.length();
        int end = start;
        while (end < body.length() && Character.isDigit(body.charAt(end))) end++;
        return Integer.valueOf(body.substring(start, end));
    }

    private String bearer(String token) { return "Bearer " + token; }
}

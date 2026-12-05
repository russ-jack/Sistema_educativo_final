package pe.idat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.HorarioCursoRepository;
import pe.idat.repository.SolicitudRepository;
import pe.idat.repository.MatriculaRepository;
import pe.idat.repository.NotaCursoRepository;
import pe.idat.repository.SeccionRepository;
import pe.idat.security.DataInitializer;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
@ActiveProfiles("test")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class DataInitializerIntegrationTests {

    @Autowired
    private DataInitializer dataInitializer;

    @Autowired
    private SeccionRepository seccionRepository;

    @Autowired
    private CursoRepository cursoRepository;

    @Autowired
    private AsignacionCursoRepository asignacionRepository;

    @Autowired
    private MatriculaRepository matriculaRepository;

    @Autowired
    private NotaCursoRepository notaCursoRepository;

    @Autowired
    private HorarioCursoRepository horarioRepository;

    @Autowired
    private SolicitudRepository solicitudRepository;

    @Test
    void siembraDatosAunqueLasSeccionesYaExistanYEraIdempotente() {
        solicitudRepository.deleteAll();
        notaCursoRepository.deleteAll();
        asignacionRepository.deleteAll();
        matriculaRepository.deleteAll();
        horarioRepository.deleteAll();
        cursoRepository.deleteAll();
        assertEquals(2, seccionRepository.count());

        dataInitializer.run();

        assertEquals(3, cursoRepository.count());
        assertEquals(3, asignacionRepository.count());
        assertEquals(2, matriculaRepository.count());
        assertEquals(2, notaCursoRepository.count());

        dataInitializer.run();

        assertEquals(3, cursoRepository.count());
        assertEquals(3, asignacionRepository.count());
        assertEquals(2, matriculaRepository.count());
        assertEquals(2, notaCursoRepository.count());
    }
}

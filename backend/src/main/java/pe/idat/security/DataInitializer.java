package pe.idat.security;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pe.idat.model.*;
import pe.idat.repository.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

@Component
@ConditionalOnProperty(name = "app.demo-data.enabled", havingValue = "true", matchIfMissing = true)
public class DataInitializer implements CommandLineRunner {

    private final RolRepository rolRepository;
    private final UsuarioRepository usuarioRepository;
    private final DocenteRepository docenteRepository;
    private final AlumnoRepository alumnoRepository;
    private final SeccionRepository seccionRepository;
    private final CursoRepository cursoRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final MatriculaRepository matriculaRepository;
    private final NotaCursoRepository notaCursoRepository;
    private final HorarioCursoRepository horarioRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(RolRepository rolRepository,
                           UsuarioRepository usuarioRepository,
                           DocenteRepository docenteRepository,
                           AlumnoRepository alumnoRepository,
                           SeccionRepository seccionRepository,
                           CursoRepository cursoRepository,
                           AsignacionCursoRepository asignacionRepository,
                           MatriculaRepository matriculaRepository,
                           NotaCursoRepository notaCursoRepository,
                           HorarioCursoRepository horarioRepository,
                           PasswordEncoder passwordEncoder) {
        this.rolRepository = rolRepository;
        this.usuarioRepository = usuarioRepository;
        this.docenteRepository = docenteRepository;
        this.alumnoRepository = alumnoRepository;
        this.seccionRepository = seccionRepository;
        this.cursoRepository = cursoRepository;
        this.asignacionRepository = asignacionRepository;
        this.matriculaRepository = matriculaRepository;
        this.notaCursoRepository = notaCursoRepository;
        this.horarioRepository = horarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        Rol rolAdmin = crearRol("ADMIN", "Administrador del sistema con acceso C/R/A/E a todos los formularios");
        Rol rolDocente = crearRol("DOCENTE", "Docente con acceso a consultar cursos/alumnos y C/R/A/E de notas (Max. 3)");
        Rol rolAlumno = crearRol("ALUMNO", "Estudiante con acceso a consultar sus cursos y notas");

        crearUsuario("00000000", "Admin", "Sistema", "admin@idat.edu.pe", "admin123", rolAdmin);
        Usuario usuarioDocente = crearUsuario(
                "11111111", "Carlos", "Mendoza Ríos", "cmendoza@idat.edu.pe", "profe123", rolDocente);
        Docente docente = crearDocente(usuarioDocente);
        Usuario usuarioAlumno = crearUsuario(
                "22222222", "Russ Jack", "Tapia Apaza", "rtapia@idat.edu.pe", "est123", rolAlumno);
        Alumno alumno = crearAlumno(usuarioAlumno, "40000001", "999999999", LocalDate.of(2000, 1, 1));
        Usuario usuarioAlumno2 = crearUsuario(
                "74859612", "María", "Quispe Huamán", "mquispe@idat.edu.pe", "est123", rolAlumno);
        Alumno alumno2 = crearAlumno(usuarioAlumno2, "40000002", "999999998", LocalDate.of(2001, 1, 1));

        Seccion seccion1 = crearSeccion("5to Ciclo - Turno Noche A", "2026-II", 35);
        Seccion seccion2 = crearSeccion("4to Ciclo - Turno Noche B", "2026-II", 30);

        Curso curso1 = crearCurso(seccion1, "Desarrollo de Interfaces 3",
                "SPA con Angular, Rutas, Guards, Interceptores HTTP y JWT.");
        Curso curso2 = crearCurso(seccion1, "Arquitectura de Servicios Web",
                "APIs RESTful con Spring Boot 4, JPA y MySQL.");
        Curso curso3 = crearCurso(seccion2, "Base de Datos Avanzadas",
                "Modelamiento relacional, índices y optimización en MySQL.");

        crearAsignacion(docente, curso1);
        crearAsignacion(docente, curso2);
        crearAsignacion(docente, curso3);
        crearMatricula(alumno, seccion1);
        crearMatricula(alumno2, seccion1);

        crearNota(curso1, alumno, "Evaluación Continua 1", "18.00", "30.00");
        crearNota(curso1, alumno, "Evaluación Parcial", "17.00", "30.00");

        crearHorario(curso1, "LUNES", "18:00", "20:00", "A101");
        crearHorario(curso2, "MARTES", "18:00", "20:00", "A102");
        crearHorario(curso3, "MIERCOLES", "18:00", "20:00", "B201");
    }

    private Rol crearRol(String nombre, String descripcion) {
        return rolRepository.findByNombreRol(nombre)
                .orElseGet(() -> rolRepository.save(new Rol(null, nombre, descripcion)));
    }

    private Usuario crearUsuario(String dni, String nombre, String apellido, String email, String rawPass, Rol rol) {
        return usuarioRepository.findByDni(dni).orElseGet(() -> {
            Usuario usuario = new Usuario();
            usuario.setDni(dni);
            usuario.setNombre(nombre);
            usuario.setApellido(apellido);
            usuario.setEmail(email);
            usuario.setPasswordHash(passwordEncoder.encode(rawPass));
            usuario.setEstado(true);
            usuario.setRol(rol);
            return usuarioRepository.save(usuario);
        });
    }

    private Docente crearDocente(Usuario usuario) {
        return docenteRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseGet(() -> {
            Docente docente = new Docente();
            docente.setUsuario(usuario);
            docente.setEspecialidad("Desarrollo Web y Frontend");
            docente.setGradoAcademico("Magíster en Ingeniería de Software");
            docente.setTelefono("999999997");
            return docenteRepository.save(docente);
        });
    }

    private Alumno crearAlumno(Usuario usuario, String dniApoderado, String telefono, LocalDate fechaNacimiento) {
        return alumnoRepository.findByUsuarioIdUsuario(usuario.getIdUsuario()).orElseGet(() -> {
            Alumno alumno = new Alumno();
            alumno.setUsuario(usuario);
            alumno.setDniApoderado(dniApoderado);
            alumno.setTelefono(telefono);
            alumno.setFechaNacimiento(fechaNacimiento);
            return alumnoRepository.save(alumno);
        });
    }

    private Seccion crearSeccion(String nombre, String periodo, Integer capacidad) {
        return seccionRepository.findByNombreSeccionAndPeriodoAcademico(nombre, periodo).orElseGet(() -> {
            Seccion seccion = new Seccion();
            seccion.setNombreSeccion(nombre);
            seccion.setPeriodoAcademico(periodo);
            seccion.setCapacidadMaxima(capacidad);
            seccion.setEstado(true);
            return seccionRepository.save(seccion);
        });
    }

    private Curso crearCurso(Seccion seccion, String nombre, String descripcion) {
        return cursoRepository.findByNombreAndSeccionIdSeccion(nombre, seccion.getIdSeccion()).orElseGet(() -> {
            Curso curso = new Curso();
            curso.setSeccion(seccion);
            curso.setNombre(nombre);
            curso.setDescripcion(descripcion);
            curso.setEstado(true);
            return cursoRepository.save(curso);
        });
    }

    private void crearAsignacion(Docente docente, Curso curso) {
        if (asignacionRepository.existsByDocenteIdDocenteAndCursoIdCurso(
                docente.getIdDocente(), curso.getIdCurso())) return;
        AsignacionCurso asignacion = new AsignacionCurso();
        asignacion.setDocente(docente);
        asignacion.setCurso(curso);
        asignacionRepository.save(asignacion);
    }

    private void crearMatricula(Alumno alumno, Seccion seccion) {
        if (matriculaRepository.existsByAlumnoIdAlumnoAndSeccionIdSeccion(
                alumno.getIdAlumno(), seccion.getIdSeccion())) return;
        Matricula matricula = new Matricula();
        matricula.setAlumno(alumno);
        matricula.setSeccion(seccion);
        matricula.setFechaMatricula(LocalDate.now());
        matriculaRepository.save(matricula);
    }

    private void crearNota(Curso curso, Alumno alumno, String nombre, String calificacion, String ponderacion) {
        if (notaCursoRepository.existsByCursoIdCursoAndAlumnoIdAlumnoAndNombreEvaluacion(
                curso.getIdCurso(), alumno.getIdAlumno(), nombre)) return;
        NotaCurso nota = new NotaCurso();
        nota.setCurso(curso);
        nota.setAlumno(alumno);
        nota.setNombreEvaluacion(nombre);
        nota.setCalificacion(new BigDecimal(calificacion));
        nota.setPonderacion(new BigDecimal(ponderacion));
        notaCursoRepository.save(nota);
    }

    private void crearHorario(Curso curso, String dia, String inicio, String fin, String aula) {
        LocalTime horaInicio = LocalTime.parse(inicio);
        LocalTime horaFin = LocalTime.parse(fin);
        if (horarioRepository.findByCursoIdCursoAndDiaSemanaAndHoraInicioAndHoraFin(
                curso.getIdCurso(), dia, horaInicio, horaFin).isPresent()) return;
        HorarioCurso horario = new HorarioCurso();
        horario.setCurso(curso);
        horario.setDiaSemana(dia);
        horario.setHoraInicio(horaInicio);
        horario.setHoraFin(horaFin);
        horario.setAula(aula);
        horario.setEstado(true);
        horarioRepository.save(horario);
    }
}

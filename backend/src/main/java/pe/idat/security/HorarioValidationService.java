package pe.idat.security;

import org.springframework.stereotype.Service;
import pe.idat.model.Alumno;
import pe.idat.model.AsignacionCurso;
import pe.idat.model.Curso;
import pe.idat.model.HorarioCurso;
import pe.idat.model.Matricula;
import pe.idat.model.Seccion;
import pe.idat.repository.AsignacionCursoRepository;
import pe.idat.repository.CursoRepository;
import pe.idat.repository.HorarioCursoRepository;
import pe.idat.repository.MatriculaRepository;

import java.time.LocalTime;
import java.util.List;
import java.util.Set;

@Service
public class HorarioValidationService {

    private static final Set<String> DIAS = Set.of(
            "LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO", "DOMINGO");

    private final HorarioCursoRepository horarioRepository;
    private final CursoRepository cursoRepository;
    private final AsignacionCursoRepository asignacionRepository;
    private final MatriculaRepository matriculaRepository;

    public HorarioValidationService(HorarioCursoRepository horarioRepository,
                                    CursoRepository cursoRepository,
                                    AsignacionCursoRepository asignacionRepository,
                                    MatriculaRepository matriculaRepository) {
        this.horarioRepository = horarioRepository;
        this.cursoRepository = cursoRepository;
        this.asignacionRepository = asignacionRepository;
        this.matriculaRepository = matriculaRepository;
    }

    public void validateHorario(Curso curso, String diaSemana, LocalTime inicio, LocalTime fin,
                                String aula, Integer idHorarioExcluido) {
        if (diaSemana == null || !DIAS.contains(diaSemana.toUpperCase())) {
            throw new IllegalArgumentException("El día de semana es inválido.");
        }
        if (inicio == null || fin == null || !inicio.isBefore(fin)) {
            throw new IllegalArgumentException("La hora de inicio debe ser anterior a la hora de fin.");
        }

        String dia = diaSemana.toUpperCase();
        List<HorarioCurso> horariosDelDia = horarioRepository.findByDiaSemanaAndEstado(dia, true);
        for (HorarioCurso existente : horariosDelDia) {
            if (idHorarioExcluido != null && existente.getIdHorario().equals(idHorarioExcluido)) continue;
            if (!overlaps(inicio, fin, existente.getHoraInicio(), existente.getHoraFin())) continue;

            if (existente.getCurso().getSeccion().getIdSeccion().equals(curso.getSeccion().getIdSeccion())) {
                throw new IllegalArgumentException("El horario se cruza con otro curso de la misma sección.");
            }
            if (shareDocente(curso, existente.getCurso())) {
                throw new IllegalArgumentException("El docente ya tiene un curso asignado en ese horario.");
            }
            if (aula != null && !aula.isBlank() && aula.trim().equalsIgnoreCase(existente.getAula())) {
                throw new IllegalArgumentException("El aula ya está ocupada en ese horario.");
            }
        }

        for (Matricula matricula : matriculaRepository.findBySeccionIdSeccion(curso.getSeccion().getIdSeccion())) {
            if (!Boolean.TRUE.equals(matricula.getEstado())) continue;
            validateStudentCandidate(matricula.getAlumno(), curso.getSeccion(), dia, inicio, fin, null);
        }
    }

    public void validateMatricula(Alumno alumno, Seccion seccionDestino, Integer idMatriculaExcluida) {
        List<HorarioCurso> horariosDestino = horariosDeSeccion(seccionDestino);
        for (HorarioCurso nuevo : horariosDestino) {
            validateStudentCandidate(alumno, seccionDestino, nuevo.getDiaSemana(),
                    nuevo.getHoraInicio(), nuevo.getHoraFin(), idMatriculaExcluida);
        }
    }

    private void validateStudentCandidate(Alumno alumno, Seccion seccionDestino, String dia,
                                          LocalTime inicio, LocalTime fin, Integer idMatriculaExcluida) {
        for (Matricula matricula : matriculaRepository.findByAlumnoIdAlumno(alumno.getIdAlumno())) {
            if (!Boolean.TRUE.equals(matricula.getEstado())) continue;
            if (idMatriculaExcluida != null && matricula.getIdMatricula().equals(idMatriculaExcluida)) continue;
            if (matricula.getSeccion().getIdSeccion().equals(seccionDestino.getIdSeccion())) continue;

            for (HorarioCurso existente : horariosDeSeccion(matricula.getSeccion())) {
                if (!existente.getDiaSemana().equals(dia)) continue;
                if (overlaps(inicio, fin, existente.getHoraInicio(), existente.getHoraFin())) {
                    throw new IllegalArgumentException(
                            "El horario se cruza con otro curso del alumno: " + existente.getCurso().getNombre());
                }
            }
        }
    }

    private List<HorarioCurso> horariosDeSeccion(Seccion seccion) {
        return cursoRepository.findBySeccionIdSeccion(seccion.getIdSeccion()).stream()
                .flatMap(curso -> horarioRepository.findByCursoIdCurso(curso.getIdCurso()).stream())
                .filter(horario -> Boolean.TRUE.equals(horario.getEstado()))
                .toList();
    }

    private boolean shareDocente(Curso primero, Curso segundo) {
        List<AsignacionCurso> asignacionesPrimero = asignacionRepository.findByCursoIdCurso(primero.getIdCurso());
        List<AsignacionCurso> asignacionesSegundo = asignacionRepository.findByCursoIdCurso(segundo.getIdCurso());
        return asignacionesPrimero.stream()
                .filter(a -> Boolean.TRUE.equals(a.getEstado()))
                .anyMatch(a1 -> asignacionesSegundo.stream()
                        .filter(a -> Boolean.TRUE.equals(a.getEstado()))
                        .anyMatch(a2 -> a1.getDocente().getIdDocente().equals(a2.getDocente().getIdDocente())));
    }

    private boolean overlaps(LocalTime inicio1, LocalTime fin1, LocalTime inicio2, LocalTime fin2) {
        return inicio1.isBefore(fin2) && inicio2.isBefore(fin1);
    }
}

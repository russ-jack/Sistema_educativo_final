package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.HorarioCurso;

import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface HorarioCursoRepository extends JpaRepository<HorarioCurso, Integer> {
    List<HorarioCurso> findByCursoIdCurso(Integer idCurso);
    List<HorarioCurso> findByDiaSemanaAndEstado(String diaSemana, Boolean estado);
    Optional<HorarioCurso> findByCursoIdCursoAndDiaSemanaAndHoraInicioAndHoraFin(
            Integer idCurso, String diaSemana, LocalTime horaInicio, LocalTime horaFin);
}

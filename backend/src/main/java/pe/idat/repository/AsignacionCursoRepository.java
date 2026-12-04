package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.AsignacionCurso;

import java.util.List;

public interface AsignacionCursoRepository extends JpaRepository<AsignacionCurso, Integer> {
    List<AsignacionCurso> findByDocenteIdDocente(Integer idDocente);
    List<AsignacionCurso> findByCursoIdCurso(Integer idCurso);
    boolean existsByDocenteIdDocenteAndCursoIdCurso(Integer idDocente, Integer idCurso);
    boolean existsByDocenteIdDocenteAndCursoIdCursoAndEstado(Integer idDocente, Integer idCurso, Boolean estado);
}

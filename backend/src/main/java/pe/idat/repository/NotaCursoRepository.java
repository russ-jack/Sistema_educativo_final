package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.NotaCurso;

import java.util.Collection;
import java.util.List;

public interface NotaCursoRepository extends JpaRepository<NotaCurso, Integer> {
    List<NotaCurso> findByAlumnoIdAlumno(Integer idAlumno);
    List<NotaCurso> findByCursoIdCurso(Integer idCurso);
    List<NotaCurso> findByCursoIdCursoIn(Collection<Integer> idsCurso);
    List<NotaCurso> findByCursoIdCursoAndAlumnoIdAlumno(Integer idCurso, Integer idAlumno);
    long countByCursoIdCursoAndAlumnoIdAlumno(Integer idCurso, Integer idAlumno);
    boolean existsByCursoIdCursoAndAlumnoIdAlumnoAndNombreEvaluacion(
            Integer idCurso, Integer idAlumno, String nombreEvaluacion);
}

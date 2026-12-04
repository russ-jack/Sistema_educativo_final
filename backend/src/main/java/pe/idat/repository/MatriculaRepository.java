package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.Matricula;

import java.util.List;

public interface MatriculaRepository extends JpaRepository<Matricula, Integer> {
    List<Matricula> findByAlumnoIdAlumno(Integer idAlumno);
    List<Matricula> findBySeccionIdSeccion(Integer idSeccion);
    boolean existsByAlumnoIdAlumnoAndSeccionIdSeccion(Integer idAlumno, Integer idSeccion);
    boolean existsByAlumnoIdAlumnoAndSeccionIdSeccionAndEstado(Integer idAlumno, Integer idSeccion, Boolean estado);
    long countBySeccionIdSeccion(Integer idSeccion);
    long countBySeccionIdSeccionAndEstado(Integer idSeccion, Boolean estado);
    long countByAlumnoIdAlumnoAndSeccionPeriodoAcademicoAndEstado(
            Integer idAlumno, String periodoAcademico, Boolean estado);
}

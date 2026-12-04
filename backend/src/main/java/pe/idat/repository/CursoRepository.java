package pe.idat.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import pe.idat.model.Curso;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CursoRepository extends JpaRepository<Curso, Integer> {
    List<Curso> findBySeccionIdSeccion(Integer idSeccion);
    List<Curso> findBySeccionIdSeccionIn(Collection<Integer> idSecciones);
    Optional<Curso> findByNombreAndSeccionIdSeccion(String nombre, Integer idSeccion);
    long countByEstado(Boolean estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Curso c WHERE c.idCurso = :idCurso")
    Optional<Curso> findByIdWithLock(@Param("idCurso") Integer idCurso);
}

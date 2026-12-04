package pe.idat.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import pe.idat.model.Seccion;

import java.util.Optional;

public interface SeccionRepository extends JpaRepository<Seccion, Integer> {
    Optional<Seccion> findByNombreSeccionAndPeriodoAcademico(String nombreSeccion, String periodoAcademico);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Seccion s WHERE s.idSeccion = :idSeccion")
    Optional<Seccion> findByIdWithLock(@Param("idSeccion") Integer idSeccion);
}

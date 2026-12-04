package pe.idat.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import pe.idat.model.Alumno;

import java.util.Optional;

public interface AlumnoRepository extends JpaRepository<Alumno, Integer> {
    Optional<Alumno> findByUsuarioIdUsuario(Integer idUsuario);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM Alumno a WHERE a.idAlumno = :idAlumno")
    Optional<Alumno> findByIdWithLock(@Param("idAlumno") Integer idAlumno);
}

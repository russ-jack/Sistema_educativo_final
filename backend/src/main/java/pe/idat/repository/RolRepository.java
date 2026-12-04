package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.Rol;

import java.util.Optional;

public interface RolRepository extends JpaRepository<Rol, Integer> {
    Optional<Rol> findByNombreRol(String nombreRol);
}

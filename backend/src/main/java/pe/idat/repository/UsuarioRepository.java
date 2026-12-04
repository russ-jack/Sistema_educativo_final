package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.Usuario;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {
    Optional<Usuario> findByDni(String dni);
    boolean existsByDni(String dni);
    boolean existsByEmail(String email);
    List<Usuario> findByRolNombreRol(String nombreRol);
    long countByRolNombreRol(String nombreRol);
}

package pe.idat.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import pe.idat.model.Solicitud;

import java.util.List;

public interface SolicitudRepository extends JpaRepository<Solicitud, Integer> {
    List<Solicitud> findBySolicitanteIdUsuario(Integer idUsuario);
    List<Solicitud> findByEstado(String estado);
    List<Solicitud> findBySeccionIdSeccionAndTipoAndEstado(Integer idSeccion, String tipo, String estado);
    boolean existsBySolicitanteIdUsuarioAndSeccionIdSeccionAndTipoAndEstado(
            Integer idUsuario, Integer idSeccion, String tipo, String estado);
    boolean existsByMatriculaIdMatriculaAndCursoDestinoIdCursoAndEstado(
            Integer idMatricula, Integer idCursoDestino, String estado);
}

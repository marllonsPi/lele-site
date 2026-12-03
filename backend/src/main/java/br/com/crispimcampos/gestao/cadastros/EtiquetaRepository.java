package br.com.crispimcampos.gestao.cadastros;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface EtiquetaRepository extends JpaRepository<Etiqueta, Long> {

	List<Etiqueta> findAllByOrderByNomeAsc();

	Optional<Etiqueta> findByNomeIgnoreCase(String nome);
}

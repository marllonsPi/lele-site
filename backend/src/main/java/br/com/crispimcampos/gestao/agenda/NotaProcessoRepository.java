package br.com.crispimcampos.gestao.agenda;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

interface NotaProcessoRepository extends JpaRepository<NotaProcesso, Long> {

	List<NotaProcesso> findByProcessoIdOrderByIdAsc(Long processoId);
}

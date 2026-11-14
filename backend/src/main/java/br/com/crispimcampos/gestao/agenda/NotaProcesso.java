package br.com.crispimcampos.gestao.agenda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Anotacao do que ja foi feito no processo (historico imutavel, trigger no banco). */
@Entity
@Table(name = "nota_processo")
class NotaProcesso {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "processo_id", nullable = false, updatable = false)
	private Long processoId;

	@Column(name = "autor_id", nullable = false, updatable = false)
	private Long autorId;

	@Column(nullable = false, updatable = false)
	private String texto;

	@Column(name = "criado_em", nullable = false, insertable = false, updatable = false)
	private Instant criadoEm;

	protected NotaProcesso() {
	}

	NotaProcesso(Long processoId, Long autorId, String texto) {
		this.processoId = processoId;
		this.autorId = autorId;
		this.texto = texto;
	}

	Long getId() { return id; }
	Long getProcessoId() { return processoId; }
	Long getAutorId() { return autorId; }
	String getTexto() { return texto; }
	Instant getCriadoEm() { return criadoEm; }
}

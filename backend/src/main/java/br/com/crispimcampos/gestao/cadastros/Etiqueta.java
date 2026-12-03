package br.com.crispimcampos.gestao.cadastros;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Marcador que as socias cadastram (ex.: Estrategico, Sensivel). Nunca e apagado: so desativado. */
@Entity
@Table(name = "etiqueta")
class Etiqueta {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 40)
	private String nome;

	@Column(nullable = false, length = 7)
	private String cor;

	@Column(nullable = false)
	private boolean ativo = true;

	protected Etiqueta() {
	}

	Etiqueta(String nome, String cor) {
		this.nome = nome;
		this.cor = cor;
	}

	void atualizar(String nome, String cor, boolean ativo) {
		this.nome = nome;
		this.cor = cor;
		this.ativo = ativo;
	}

	Long getId() { return id; }
	String getNome() { return nome; }
	String getCor() { return cor; }
	boolean isAtivo() { return ativo; }
}

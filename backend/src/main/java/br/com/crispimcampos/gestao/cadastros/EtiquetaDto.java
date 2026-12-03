package br.com.crispimcampos.gestao.cadastros;

public record EtiquetaDto(Long id, String nome, String cor, boolean ativo) {

	static EtiquetaDto de(Etiqueta e) {
		return new EtiquetaDto(e.getId(), e.getNome(), e.getCor(), e.isAtivo());
	}
}

package br.com.crispimcampos.gestao.relatorios;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.crispimcampos.gestao.importacao.XlsxLeitor;
import java.util.List;
import org.junit.jupiter.api.Test;

class XlsxEscritorTest {

	@Test
	void geraPlanilhaQueOLeitorReconheceComTituloCabecalhoELinhas() {
		var dados = new RelatorioDados("Agenda da semana", "Todo o escritorio", List.of("Data", "Cliente", "Descricao"),
				List.of(List.of("14/11/2026", "Cliente Ficticio & Cia", "Replica <urgente>"), List.of("15/11/2026", "Outro", "")),
				"13/11/2026 20:00");
		var abas = XlsxLeitor.ler(XlsxEscritor.gerar(dados));
		assertThat(abas).hasSize(1);
		var linhas = abas.get(0).linhas();
		assertThat(linhas.get(0).texto("A")).isEqualTo("Agenda da semana");
		assertThat(linhas.stream().filter(l -> l.numero() == 4).findFirst().orElseThrow().texto("B")).isEqualTo("Cliente");
		var primeira = linhas.stream().filter(l -> l.numero() == 5).findFirst().orElseThrow();
		assertThat(primeira.texto("B")).isEqualTo("Cliente Ficticio & Cia");
		assertThat(primeira.texto("C")).isEqualTo("Replica <urgente>");
	}

	@Test
	void letrasDeColuna() {
		assertThat(XlsxEscritor.coluna(0)).isEqualTo("A");
		assertThat(XlsxEscritor.coluna(25)).isEqualTo("Z");
		assertThat(XlsxEscritor.coluna(26)).isEqualTo("AA");
	}
}

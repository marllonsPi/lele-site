package br.com.crispimcampos.gestao.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.com.crispimcampos.gestao.cadastros.CadastroService;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

class ConclusaoProcessoServiceTest {

	AgendamentoRepository repo = mock(AgendamentoRepository.class);
	CadastroService cadastros = mock(CadastroService.class);
	Clock relogio = Clock.fixed(Instant.parse("2026-11-13T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));
	ConclusaoProcessoService servico = new ConclusaoProcessoService(repo, cadastros, relogio);
	UsuarioLogado socia = new UsuarioLogado(1L, "S", "s@exemplo.test", "x", Perfil.SOCIA, true);

	@Test
	void naoConcluiComItemEmAbertoEDizOQueFalta() {
		Agendamento a = Agendamento.lancarPrazo(10L, 3L, TipoAgendamento.REP, "Replica", 3L, 1L, false,
				LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-20"), LocalDate.parse("2026-11-25"));
		when(repo.findByProcessoIdAndStatusIn(eq(10L), any())).thenReturn(List.of(a));
		assertThatThrownBy(() -> servico.concluir(socia, 10L)).isInstanceOf(RegraDeAgendaException.class)
				.hasMessageContaining("1 item(ns) em aberto").hasMessageContaining("REP (Replica)");
		verify(cadastros, never()).concluirProcesso(any(), any(), any());
	}

	@Test
	void concluiQuandoNaoHaPendencia() {
		when(repo.findByProcessoIdAndStatusIn(eq(10L), any())).thenReturn(List.of());
		servico.concluir(socia, 10L);
		verify(cadastros).concluirProcesso(socia, 10L, Instant.parse("2026-11-13T15:00:00Z"));
	}

	@Test
	void novosTiposSaoPrazosEAudienciaEAtendimentoContinuamCompromissos() {
		for (var t : List.of(TipoAgendamento.RZF, TipoAgendamento.CSE, TipoAgendamento.MPR, TipoAgendamento.REP,
				TipoAgendamento.EMI, TipoAgendamento.DSP, TipoAgendamento.ACJ, TipoAgendamento.ACE)) {
			assertThat(t.ehPrazo()).as(t.name()).isTrue();
			assertThat(t.name()).hasSize(3);
		}
		assertThat(TipoAgendamento.AUD.ehPrazo()).isFalse();
	}
}

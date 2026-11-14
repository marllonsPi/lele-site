package br.com.crispimcampos.gestao.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.com.crispimcampos.gestao.acesso.Escopo;
import br.com.crispimcampos.gestao.acesso.Visibilidade;
import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import br.com.crispimcampos.gestao.contas.UsuarioService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class ReagendamentoServiceTest {

	AgendamentoRepository repo = mock(AgendamentoRepository.class);
	Visibilidade visibilidade = mock(Visibilidade.class);
	RegrasAgendamento regras = new RegrasAgendamento(repo, visibilidade, mock(UsuarioService.class));
	ObservacaoRepository observacoes = mock(ObservacaoRepository.class);
	Clock relogio = Clock.fixed(Instant.parse("2026-11-13T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));
	ReagendamentoService servico = new ReagendamentoService(repo, observacoes, regras, mock(AuditoriaService.class), relogio);

	UsuarioLogado socia = new UsuarioLogado(1L, "S", "s@exemplo.test", "x", Perfil.SOCIA, true);
	UsuarioLogado estagiario = new UsuarioLogado(9L, "E", "e@exemplo.test", "x", Perfil.ESTAGIARIO, true);
	UsuarioLogado alheio = new UsuarioLogado(5L, "A", "a@exemplo.test", "x", Perfil.ADVOGADO, true);

	Agendamento prazo() {
		Agendamento a = Agendamento.lancarPrazo(10L, 3L, TipoAgendamento.REP, "Replica", 3L, 2L, false,
				LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-20"), LocalDate.parse("2026-11-25"));
		ReflectionTestUtils.setField(a, "id", 50L);
		ReflectionTestUtils.setField(a, "status", StatusAgendamento.PENDENTE);
		when(repo.findById(50L)).thenReturn(Optional.of(a));
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, 3L)).thenReturn(true);
		when(visibilidade.podeVer(alheio, Escopo.AGENDAMENTO, 3L)).thenReturn(true);
		return a;
	}

	@Test
	void prazoMudaSoADataDeTrabalhoENuncaPassaDoFatalERegistraMotivo() {
		Agendamento a = prazo();
		var r = servico.reagendar(socia, 50L, LocalDate.parse("2026-11-24"), null, "Aguardando documentos do cliente");
		assertThat(a.getPrazoInterno()).isEqualTo(LocalDate.parse("2026-11-24"));
		assertThat(a.getPrazoFatal()).isEqualTo(LocalDate.parse("2026-11-25"));
		assertThat(a.getStatus()).isEqualTo(StatusAgendamento.PENDENTE);
		assertThat(r.item().data()).isEqualTo(LocalDate.parse("2026-11-24"));
		verify(observacoes).save(argThat(o -> o.getTexto().contains("20/11/2026 para 24/11/2026") && o.getTexto().contains("Aguardando documentos")));
		assertThatThrownBy(() -> servico.reagendar(socia, 50L, LocalDate.parse("2026-11-26"), null, "x"))
				.isInstanceOf(RegraDeAgendaException.class).hasMessageContaining("prazo fatal");
	}

	@Test
	void exigeMotivoEstagiarioENaoDonoSaoRecusados() {
		prazo();
		assertThatThrownBy(() -> servico.reagendar(socia, 50L, LocalDate.parse("2026-11-22"), null, "  "))
				.isInstanceOf(RegraDeAgendaException.class).hasMessageContaining("motivo");
		assertThatThrownBy(() -> servico.reagendar(alheio, 50L, LocalDate.parse("2026-11-22"), null, "x"))
				.isInstanceOf(RegraDeAgendaException.class);
		assertThatThrownBy(() -> servico.reagendar(estagiario, 50L, LocalDate.parse("2026-11-22"), null, "x"))
				.isInstanceOf(AgendaNaoEncontradaException.class);
	}

	@Test
	void audienciaMudaDiaEHoraEAvisaConflito() {
		Instant inicio = Instant.parse("2026-11-20T17:00:00Z");
		Agendamento a = Agendamento.marcarCompromisso(10L, 3L, TipoAgendamento.AUD, "Instrucao", 3L, 1L, false, inicio, 60,
				Modalidade.ONLINE, "link", null, null);
		ReflectionTestUtils.setField(a, "id", 60L);
		Agendamento outra = Agendamento.marcarCompromisso(11L, 3L, TipoAgendamento.AUD, "Outra", 3L, 1L, false,
				Instant.parse("2026-11-25T17:30:00Z"), 60, Modalidade.ONLINE, "link", null, null);
		ReflectionTestUtils.setField(outra, "id", 61L);
		when(repo.findById(60L)).thenReturn(Optional.of(a));
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, 3L)).thenReturn(true);
		when(repo.findCompromissosIniciandoEntre(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
				org.mockito.ArgumentMatchers.any())).thenReturn(List.of(outra));

		var r = servico.reagendar(socia, 60L, LocalDate.parse("2026-11-25"), LocalTime.parse("14:00"), "Pedido do juizo");

		assertThat(a.getInicioEm()).isEqualTo(Instant.parse("2026-11-25T17:00:00Z"));
		assertThat(r.avisos()).hasSize(1);
		assertThatThrownBy(() -> servico.reagendar(socia, 60L, LocalDate.parse("2026-11-26"), null, "x"))
				.isInstanceOf(RegraDeAgendaException.class).hasMessageContaining("hora");
	}
}

package br.com.crispimcampos.gestao.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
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
import java.time.ZoneId;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class ProvidenciaServiceTest {

	AgendamentoRepository repo = mock(AgendamentoRepository.class);
	Visibilidade visibilidade = mock(Visibilidade.class);
	RegrasAgendamento regras = new RegrasAgendamento(repo, visibilidade, mock(UsuarioService.class));
	ObservacaoRepository observacoes = mock(ObservacaoRepository.class);
	Clock relogio = Clock.fixed(Instant.parse("2026-11-13T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));
	ProvidenciaService servico = new ProvidenciaService(regras, observacoes, mock(AuditoriaService.class), relogio);

	UsuarioLogado responsavel = new UsuarioLogado(3L, "R", "r@exemplo.test", "x", Perfil.ADVOGADO, true);
	UsuarioLogado socia = new UsuarioLogado(1L, "S", "s@exemplo.test", "x", Perfil.SOCIA, true);
	UsuarioLogado colega = new UsuarioLogado(5L, "C", "c@exemplo.test", "x", Perfil.ADVOGADO, true);

	Agendamento item() {
		Agendamento a = Agendamento.lancarPrazo(10L, 3L, TipoAgendamento.REP, "Replica", 3L, 2L, false,
				LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-20"), LocalDate.parse("2026-11-25"));
		ReflectionTestUtils.setField(a, "id", 50L);
		when(repo.findById(50L)).thenReturn(Optional.of(a));
		when(visibilidade.podeVer(any(), org.mockito.ArgumentMatchers.eq(Escopo.AGENDAMENTO), org.mockito.ArgumentMatchers.eq(3L))).thenReturn(true);
		return a;
	}

	@Test
	void responsavelDefineESociaTambemERegistraNoHistorico() {
		Agendamento a = item();
		var dto = servico.definir(responsavel, 50L, "  Juntar procuracao e protocolar a replica  ");
		assertThat(dto.providencia()).isEqualTo("Juntar procuracao e protocolar a replica");
		verify(observacoes).save(argThat(o -> o.getTexto().startsWith("Providencia definida: Juntar procuracao") && o.getAutorId().equals(3L)));
		assertThat(servico.definir(socia, 50L, "Priorizar").providencia()).isEqualTo("Priorizar");
		assertThat(a.getProvidencia()).isEqualTo("Priorizar");
	}

	@Test
	void outroAdvogadoNaoDefineEIgualNaoDuplicaHistorico() {
		item();
		assertThatThrownBy(() -> servico.definir(colega, 50L, "x")).isInstanceOf(RegraDeAgendaException.class);
		servico.definir(responsavel, 50L, "Ligar ao cliente");
		servico.definir(responsavel, 50L, "Ligar ao cliente");
		verify(observacoes, org.mockito.Mockito.times(1)).save(any());
		servico.definir(responsavel, 50L, "  ");
		verify(observacoes).save(argThat(o -> o.getTexto().equals("Providencia removida")));
		verify(observacoes, never()).deleteById(any());
	}
}

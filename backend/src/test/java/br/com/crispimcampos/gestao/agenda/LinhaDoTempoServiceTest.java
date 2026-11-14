package br.com.crispimcampos.gestao.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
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
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class LinhaDoTempoServiceTest {

	AgendamentoRepository repo = mock(AgendamentoRepository.class);
	Visibilidade visibilidade = mock(Visibilidade.class);
	RegrasAgendamento regras = new RegrasAgendamento(repo, visibilidade, mock(UsuarioService.class));
	ConferenciaRepository conferencias = mock(ConferenciaRepository.class);
	ObservacaoRepository observacoes = mock(ObservacaoRepository.class);
	AnexoRepository anexos = mock(AnexoRepository.class);
	NotaProcessoRepository notas = mock(NotaProcessoRepository.class);
	AuditoriaService auditoria = mock(AuditoriaService.class);
	Clock relogio = Clock.fixed(Instant.parse("2026-11-13T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));
	LinhaDoTempoService servico = new LinhaDoTempoService(repo, conferencias, observacoes, anexos, notas, regras, auditoria, relogio);

	UsuarioLogado socia = new UsuarioLogado(1L, "S", "s@exemplo.test", "x", Perfil.SOCIA, true);
	UsuarioLogado outro = new UsuarioLogado(4L, "O", "o@exemplo.test", "x", Perfil.ADVOGADO, true);

	Agendamento prazo(long id, long titular) {
		Agendamento a = Agendamento.lancarPrazo(10L, titular, TipoAgendamento.CON, "Contestacao", 3L, 1L, false,
				LocalDate.parse("2026-11-01"), LocalDate.parse("2026-11-20"), LocalDate.parse("2026-11-25"));
		ReflectionTestUtils.setField(a, "id", id);
		ReflectionTestUtils.setField(a, "criadoEm", Instant.parse("2026-11-02T12:00:00Z"));
		return a;
	}

	@Test
	void reuneItensDoProcessoEOrdenaEventosDoMaisRecenteAoMaisAntigo() {
		Agendamento a = prazo(50L, 3L);
		ReflectionTestUtils.setField(a, "conferidoEm", Instant.parse("2026-11-03T12:00:00Z"));
		Agendamento b = prazo(51L, 3L);
		when(repo.findById(50L)).thenReturn(Optional.of(a));
		when(repo.findByProcessoIdOrderByIdAsc(10L)).thenReturn(List.of(a, b));
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, 3L)).thenReturn(true);
		when(conferencias.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(conferencias.findByAgendamentoIdOrderByIdAsc(51L)).thenReturn(List.of());
		when(observacoes.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(observacoes.findByAgendamentoIdOrderByIdAsc(51L)).thenReturn(List.of());
		when(anexos.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(anexos.findByAgendamentoIdOrderByIdAsc(51L)).thenReturn(List.of());

		var lt = servico.montar(socia, 50L);

		assertThat(lt.processoId()).isEqualTo(10L);
		assertThat(lt.itens()).extracting(AgendaItemDto::id).containsExactly(50L, 51L);
		assertThat(lt.eventos()).hasSize(3);
		assertThat(lt.eventos().get(0).tipo()).isEqualTo(LinhaDoTempo.TipoEvento.PRAZO_CONFERIDO);
		assertThat(lt.eventos()).extracting(LinhaDoTempo.Evento::quando).isSortedAccordingTo(java.util.Comparator.reverseOrder());
	}

	@Test
	void itemDeOutroTitularNaoApareceENemAbre() {
		Agendamento a = prazo(50L, 3L);
		Agendamento alheio = prazo(52L, 9L);
		when(repo.findById(50L)).thenReturn(Optional.of(a));
		when(repo.findByProcessoIdOrderByIdAsc(10L)).thenReturn(List.of(a, alheio));
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, 3L)).thenReturn(true);
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, 9L)).thenReturn(false);
		when(conferencias.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(observacoes.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(anexos.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());

		assertThat(servico.montar(socia, 50L).itens()).extracting(AgendaItemDto::id).containsExactly(50L);
		assertThatThrownBy(() -> servico.montar(outro, 50L)).isInstanceOf(AgendaNaoEncontradaException.class);
	}

	@Test
	void notaDoProcessoEntraNaLinhaEGravaAutor() {
		Agendamento a = prazo(50L, 3L);
		when(repo.findById(50L)).thenReturn(Optional.of(a));
		when(repo.findByProcessoIdOrderByIdAsc(10L)).thenReturn(List.of(a));
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, 3L)).thenReturn(true);
		var n = new NotaProcesso(10L, 1L, "Protocolei a peticao");
		ReflectionTestUtils.setField(n, "criadoEm", Instant.parse("2026-11-12T12:00:00Z"));
		when(notas.findByProcessoIdOrderByIdAsc(10L)).thenReturn(List.of(n));
		when(conferencias.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(observacoes.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());
		when(anexos.findByAgendamentoIdOrderByIdAsc(50L)).thenReturn(List.of());

		servico.anotar(socia, 50L, "  Protocolei a peticao ");
		org.mockito.Mockito.verify(notas).save(org.mockito.ArgumentMatchers.argThat(x -> x.getTexto().equals("Protocolei a peticao")
				&& x.getAutorId().equals(1L) && x.getProcessoId().equals(10L)));
		assertThat(servico.montar(socia, 50L).eventos()).anyMatch(e -> e.tipo() == LinhaDoTempo.TipoEvento.NOTA
				&& "Protocolei a peticao".equals(e.detalhe()));
		assertThatThrownBy(() -> servico.anotar(socia, 50L, "  ")).isInstanceOf(RegraDeAgendaException.class);
		assertThatThrownBy(() -> servico.anotar(outro, 50L, "x")).isInstanceOf(AgendaNaoEncontradaException.class);
	}
}

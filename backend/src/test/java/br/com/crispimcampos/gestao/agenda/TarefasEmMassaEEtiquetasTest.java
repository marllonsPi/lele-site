package br.com.crispimcampos.gestao.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.com.crispimcampos.gestao.acesso.Escopo;
import br.com.crispimcampos.gestao.acesso.Visibilidade;
import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.cadastros.EtiquetaService;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioDto;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import br.com.crispimcampos.gestao.contas.UsuarioService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

/** Tela de tarefas: periodo/equipe, alteracao em massa e etiquetas da tarefa (dados ficticios). */
class TarefasEmMassaEEtiquetasTest {

	static final long SOCIA = 1, ADVOGADA = 3, OUTRA = 4, ESTAGIARIO = 6;
	Clock relogio = Clock.fixed(Instant.parse("2026-11-13T15:00:00Z"), ZoneId.of("America/Sao_Paulo"));
	LocalDate hoje = LocalDate.parse("2026-11-13");

	AgendamentoRepository repo = mock(AgendamentoRepository.class);
	Visibilidade visibilidade = mock(Visibilidade.class);
	UsuarioService usuarios = mock(UsuarioService.class);
	ObservacaoRepository observacoes = mock(ObservacaoRepository.class);
	EtiquetaService catalogo = mock(EtiquetaService.class);
	RegrasAgendamento regras = new RegrasAgendamento(repo, visibilidade, usuarios);
	AuditoriaService auditoria = mock(AuditoriaService.class);
	ReagendamentoService reagendamento = new ReagendamentoService(repo, observacoes, regras, auditoria, relogio);
	AlteracaoEmMassaService emMassa = new AlteracaoEmMassaService(regras, reagendamento, observacoes, usuarios, auditoria, relogio);
	EtiquetaAgendamentoService etiquetas = new EtiquetaAgendamentoService(regras, catalogo, auditoria, relogio);
	AgendaService agenda = new AgendaService(repo, visibilidade, relogio);

	UsuarioLogado socia = ator(SOCIA, Perfil.SOCIA);
	UsuarioLogado advogada = ator(ADVOGADA, Perfil.ADVOGADO);
	UsuarioLogado outra = ator(OUTRA, Perfil.ADVOGADO);

	static UsuarioLogado ator(long id, Perfil p) {
		return new UsuarioLogado(id, "T" + id, "u" + id + "@exemplo.test", "x", p, true);
	}

	@BeforeEach
	void prepara() {
		for (long id : new long[] {SOCIA, ADVOGADA, OUTRA}) {
			when(usuarios.buscar(id)).thenReturn(new UsuarioDto(id, "Pessoa " + id, "u" + id + "@exemplo.test",
					id == SOCIA ? Perfil.SOCIA : Perfil.ADVOGADO, true, null, List.of()));
		}
		when(visibilidade.podeVer(any(), any(), any())).thenReturn(false);
		when(visibilidade.podeVer(socia, Escopo.AGENDAMENTO, ADVOGADA)).thenReturn(true);
		when(visibilidade.podeVer(advogada, Escopo.AGENDAMENTO, ADVOGADA)).thenReturn(true);
		when(visibilidade.podeVer(outra, Escopo.AGENDAMENTO, ADVOGADA)).thenReturn(true);
		when(repo.findCompromissosIniciandoEntre(any(), any(), any())).thenReturn(List.of());
	}

	Agendamento prazo(long id, LocalDate interno, StatusAgendamento status) {
		Agendamento a = Agendamento.lancarPrazo(10L, ADVOGADA, TipoAgendamento.REP, "Replica", ADVOGADA, OUTRA, false,
				interno.minusDays(10), interno, interno.plusDays(5));
		ReflectionTestUtils.setField(a, "id", id);
		ReflectionTestUtils.setField(a, "status", status);
		when(repo.findById(id)).thenReturn(Optional.of(a));
		return a;
	}

	@Test
	void periodoMostraVencidoAntigoEFiltraPorDataEEquipeSoParaSocia() {
		when(visibilidade.titularesVisiveis(advogada, Escopo.AGENDAMENTO)).thenReturn(Set.of(ADVOGADA));
		var itens = List.of(prazo(1, hoje.minusDays(40), StatusAgendamento.PENDENTE), prazo(2, hoje, StatusAgendamento.PENDENTE),
				prazo(3, hoje.plusDays(20), StatusAgendamento.PENDENTE));
		when(repo.findAgenda(any(), any(), any())).thenReturn(itens);
		assertThat(agenda.agenda(advogada, null)).extracting(AgendaItemDto::id).containsExactly(2L, 3L);
		assertThat(agenda.agenda(advogada, null, hoje.minusDays(45), hoje.plusDays(1), false)).extracting(AgendaItemDto::id)
				.containsExactly(1L, 2L);
		assertThatThrownBy(() -> agenda.agenda(advogada, null, hoje, hoje.minusDays(1), false)).hasMessageContaining("Periodo");
		assertThatThrownBy(() -> agenda.agenda(advogada, null, hoje, hoje.plusDays(200), false)).hasMessageContaining("Periodo");
		assertThatThrownBy(() -> agenda.agenda(advogada, null, null, null, true)).isInstanceOf(RegraDeAgendaException.class);

		when(visibilidade.titularesVisiveis(socia, Escopo.AGENDAMENTO)).thenReturn(Set.of(ADVOGADA));
		var daEquipe = List.of(prazo(4, hoje.plusDays(2), StatusAgendamento.PENDENTE));
		when(repo.findByTitularIdInAndStatusIn(any(), any())).thenReturn(daEquipe);
		assertThat(agenda.agenda(socia, null, hoje, hoje.plusDays(7), true)).extracting(AgendaItemDto::id).containsExactly(4L);
	}

	@Test
	void emMassaTrocaResponsavelEReagendaComMotivoEmCadaItem() {
		Agendamento a = prazo(1, hoje.plusDays(1), StatusAgendamento.PENDENTE);
		Agendamento b = prazo(2, hoje.plusDays(2), StatusAgendamento.AGUARDANDO_CONFERENCIA_PRAZO);
		var r = emMassa.aplicar(socia, List.of(1L, 2L, 1L), OUTRA, hoje.plusDays(3), "Ferias da advogada");
		assertThat(r.itens()).hasSize(2);
		assertThat(a.getResponsavelId()).isEqualTo(OUTRA);
		assertThat(b.getResponsavelId()).isEqualTo(OUTRA);
		assertThat(a.getPrazoInterno()).isEqualTo(hoje.plusDays(3));
		assertThat(a.getPrazoFatal()).as("fatal nunca muda").isEqualTo(hoje.plusDays(6));
		verify(observacoes).save(argThat(o -> o.getAgendamentoId() == 1L && o.getTexto().contains("Pessoa 3 para Pessoa 4")
				&& o.getTexto().contains("Ferias da advogada")));
	}

	@Test
	void emMassaSoSociaComMotivoEItemEmAbertoENaoPassaDoFatal() {
		prazo(1, hoje.plusDays(1), StatusAgendamento.PENDENTE);
		prazo(2, hoje.plusDays(1), StatusAgendamento.CONFERIDO);
		assertThatThrownBy(() -> emMassa.aplicar(advogada, List.of(1L), OUTRA, null, "x")).isInstanceOf(RegraDeAgendaException.class);
		assertThatThrownBy(() -> emMassa.aplicar(socia, List.of(1L), OUTRA, null, " ")).hasMessageContaining("motivo");
		assertThatThrownBy(() -> emMassa.aplicar(socia, List.of(1L), null, null, "x")).hasMessageContaining("responsavel");
		assertThatThrownBy(() -> emMassa.aplicar(socia, List.of(), OUTRA, null, "x")).hasMessageContaining("ao menos");
		assertThatThrownBy(() -> emMassa.aplicar(socia, List.of(1L, 2L), OUTRA, null, "x")).hasMessageContaining("Item 2");
		assertThatThrownBy(() -> emMassa.aplicar(socia, List.of(1L), null, hoje.plusDays(30), "x"))
				.hasMessageContaining("Item 1").hasMessageContaining("prazo fatal");
	}

	@Test
	void etiquetaDaTarefaSoResponsavelOuSociaEErroDoCatalogoViraRegra() {
		Agendamento a = prazo(1, hoje, StatusAgendamento.PENDENTE);
		when(catalogo.validarAtribuicao(List.of(7L), Set.of())).thenReturn(Set.of(7L));
		assertThat(etiquetas.definir(advogada, 1L, List.of(7L)).etiquetaIds()).containsExactly(7L);
		assertThat(a.getEtiquetaIds()).containsExactly(7L);
		assertThatThrownBy(() -> etiquetas.definir(outra, 1L, List.of())).isInstanceOf(RegraDeAgendaException.class)
				.hasMessageContaining("responsavel");
		when(catalogo.validarAtribuicao(any(), any())).thenThrow(mock(br.com.crispimcampos.gestao.cadastros.RegraDeCadastroException.class));
		assertThatThrownBy(() -> etiquetas.definir(socia, 1L, List.of(9L))).isInstanceOf(RegraDeAgendaException.class);
	}
}

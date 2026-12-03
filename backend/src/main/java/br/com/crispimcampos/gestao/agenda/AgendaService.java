package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.acesso.Escopo;
import br.com.crispimcampos.gestao.acesso.Visibilidade;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Agenda individual (item 7): afazeres em aberto de uma pessoa, com cor de status, urgencia e alerta de
 * audiencia (10 dias). Prazo aparece na data de trabalho (prazo interno). Itens vencidos ha mais de 30 dias
 * saem da agenda (pendencia 2) mas continuam nos dados. Socia pode ver a agenda de outra pessoa.
 */
@Service
public class AgendaService {

	private static final Set<StatusAgendamento> ABERTOS = Set.of(StatusAgendamento.AGUARDANDO_CONFERENCIA_PRAZO,
			StatusAgendamento.PENDENTE, StatusAgendamento.DEVOLVIDO);

	private final AgendamentoRepository agendamentos;
	private final Visibilidade visibilidade;
	private final Clock relogio;

	AgendaService(AgendamentoRepository agendamentos, Visibilidade visibilidade, Clock relogio) {
		this.agendamentos = agendamentos;
		this.visibilidade = visibilidade;
		this.relogio = relogio;
	}

	@Transactional(readOnly = true)
	public List<AgendaItemDto> agenda(UsuarioLogado ator, Long usuarioId) {
		return agenda(ator, usuarioId, null, null, false);
	}

	/** Periodo maximo da tela de tarefas e do calendario (um pouco mais que tres meses). */
	static final int DIAS_MAXIMOS_PERIODO = 100;

	/**
	 * Tela de tarefas e calendario: com {@code de}/{@code ate} mostra so o periodo (sem o corte dos 30 dias, para o
	 * calendario enxergar o mes inteiro). {@code equipe}: socia ve os itens em aberto de todos os titulares visiveis.
	 */
	@Transactional(readOnly = true)
	public List<AgendaItemDto> agenda(UsuarioLogado ator, Long usuarioId, LocalDate de, LocalDate ate, boolean equipe) {
		if (de != null && ate != null && (ate.isBefore(de) || ate.isAfter(de.plusDays(DIAS_MAXIMOS_PERIODO)))) {
			throw RegrasAgendamento.regra("Periodo invalido (ate " + DIAS_MAXIMOS_PERIODO + " dias)");
		}
		if (equipe) {
			if (ator.perfil() != Perfil.SOCIA) {
				throw RegrasAgendamento.proibido("Somente socias veem a agenda da equipe");
			}
			return todosAbertos(ator).stream().filter(i -> noPeriodo(i, de, ate)).toList();
		}
		if (de == null && ate == null) {
			return agendaPadrao(ator, usuarioId);
		}
		return agendaPadrao(ator, usuarioId, false).stream().filter(i -> noPeriodo(i, de, ate)).toList();
	}

	private static boolean noPeriodo(AgendaItemDto i, LocalDate de, LocalDate ate) {
		return (de == null || !i.data().isBefore(de)) && (ate == null || !i.data().isAfter(ate));
	}

	private List<AgendaItemDto> agendaPadrao(UsuarioLogado ator, Long usuarioId) {
		return agendaPadrao(ator, usuarioId, true);
	}

	private List<AgendaItemDto> agendaPadrao(UsuarioLogado ator, Long usuarioId, boolean cortarVencidosAntigos) {
		Long alvo = usuarioId == null ? ator.id() : usuarioId;
		if (!alvo.equals(ator.id()) && ator.perfil() != Perfil.SOCIA) {
			throw RegrasAgendamento.proibido("Somente socias veem a agenda de outra pessoa");
		}
		List<Agendamento> itens;
		if (ator.perfil() == Perfil.ESTAGIARIO) {
			itens = agendamentos.findAgendaAtribuida(ator.id(), ABERTOS);
		} else {
			Set<Long> titulares = visibilidade.titularesVisiveis(ator, Escopo.AGENDAMENTO);
			if (titulares.isEmpty()) {
				return List.of();
			}
			itens = agendamentos.findAgenda(alvo, titulares, ABERTOS);
		}
		LocalDate hoje = LocalDate.now(relogio);
		return itens.stream().map(a -> AgendaItemDto.de(a, hoje, relogio.getZone()))
				.filter(i -> !cortarVencidosAntigos || !i.data().isBefore(hoje.minusDays(StatusVisual.DIAS_VENCIDO_VISIVEL)))
				.sorted(ORDEM).toList();
	}

	/**
	 * Todos os itens em aberto dos titulares visiveis, de qualquer responsavel e sem corte de 30 dias (base do
	 * painel das socias). Estagiario e demais perfis sem titulares recebem lista vazia.
	 */
	@Transactional(readOnly = true)
	public List<AgendaItemDto> todosAbertos(UsuarioLogado ator) {
		Set<Long> titulares = visibilidade.titularesVisiveis(ator, Escopo.AGENDAMENTO);
		if (titulares.isEmpty()) {
			return List.of();
		}
		LocalDate hoje = LocalDate.now(relogio);
		return agendamentos.findByTitularIdInAndStatusIn(titulares, ABERTOS).stream()
				.map(a -> AgendaItemDto.de(a, hoje, relogio.getZone())).sorted(ORDEM).toList();
	}

	/**
	 * SOMENTE para tarefas do sistema (alertas): todos os itens em aberto, sem filtro de visibilidade. Nenhum controller
	 * expoe este metodo.
	 */
	@Transactional(readOnly = true)
	public List<AgendaItemDto> abertosParaAlertas() {
		LocalDate hoje = LocalDate.now(relogio);
		return agendamentos.findByStatusIn(ABERTOS).stream().map(a -> AgendaItemDto.de(a, hoje, relogio.getZone())).toList();
	}

	public record Finalizado(AgendaItemDto item, Long finalizadoPor, java.time.Instant finalizadoEm) {
	}

	/** Itens finalizados (em conferencia ou conferidos) no periodo, dos titulares visiveis. */
	@Transactional(readOnly = true)
	public List<Finalizado> finalizadosNoPeriodo(UsuarioLogado ator, LocalDate de, LocalDate ate) {
		Set<Long> titulares = visibilidade.titularesVisiveis(ator, Escopo.AGENDAMENTO);
		if (titulares.isEmpty()) {
			return List.of();
		}
		LocalDate hoje = LocalDate.now(relogio);
		var zona = relogio.getZone();
		return agendamentos.findByTitularIdInAndFinalizadoEmGreaterThanEqualAndFinalizadoEmLessThan(titulares,
				de.atStartOfDay(zona).toInstant(), ate.plusDays(1).atStartOfDay(zona).toInstant()).stream()
				.filter(a -> a.getStatus() != StatusAgendamento.DEVOLVIDO)
				.map(a -> new Finalizado(AgendaItemDto.de(a, hoje, zona), a.getFinalizadoPor(), a.getFinalizadoEm()))
				.sorted(Comparator.comparing(f -> f.finalizadoEm())).toList();
	}

	/** Por dia; no dia, compromissos com hora primeiro e em ordem de horario; depois urgentes. */
	static final Comparator<AgendaItemDto> ORDEM = Comparator.comparing(AgendaItemDto::data)
			.thenComparing(AgendaItemDto::hora, Comparator.nullsLast(Comparator.naturalOrder()))
			.thenComparing(AgendaItemDto::urgente, Comparator.reverseOrder())
			.thenComparing(AgendaItemDto::id);
}

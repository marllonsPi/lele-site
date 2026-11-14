package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reagendar um item em aberto. Prazo: muda so a data de trabalho (interno), nunca depois do prazo fatal, que continua
 * o da conferencia (invariante 2: o fatal nao muda por aqui). Audiencia/atendimento: novo dia e hora, com aviso de
 * conflito. Todo reagendamento fica registrado como observacao do item (historico imutavel), com o motivo.
 */
@Service
public class ReagendamentoService {

	private static final Set<StatusAgendamento> ABERTOS = Set.of(StatusAgendamento.AGUARDANDO_CONFERENCIA_PRAZO,
			StatusAgendamento.PENDENTE, StatusAgendamento.DEVOLVIDO);
	private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("dd/MM/yyyy");
	private static final DateTimeFormatter DH = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

	public record Reagendado(AgendaItemDto item, List<Conflitos.Aviso> avisos) {
	}

	private final AgendamentoRepository agendamentos;
	private final ObservacaoRepository observacoes;
	private final RegrasAgendamento regras;
	private final AuditoriaService auditoria;
	private final Clock relogio;

	ReagendamentoService(AgendamentoRepository agendamentos, ObservacaoRepository observacoes, RegrasAgendamento regras,
			AuditoriaService auditoria, Clock relogio) {
		this.agendamentos = agendamentos;
		this.observacoes = observacoes;
		this.regras = regras;
		this.auditoria = auditoria;
		this.relogio = relogio;
	}

	@Transactional
	public Reagendado reagendar(UsuarioLogado ator, Long id, LocalDate novaData, LocalTime novaHora, String motivo) {
		Agendamento a = regras.obterVisivel(ator, id);
		if (ator.perfil() == Perfil.ESTAGIARIO) {
			throw RegrasAgendamento.proibido("Estagiario nao reagenda");
		}
		boolean dono = ator.id().equals(a.getResponsavelId()) || ator.id().equals(a.getCriadoPor());
		if (ator.perfil() != Perfil.SOCIA && !dono) {
			throw RegrasAgendamento.proibido("Somente socia, o responsavel ou quem criou o item reagenda");
		}
		if (!ABERTOS.contains(a.getStatus())) {
			throw RegrasAgendamento.regra("So e possivel reagendar item em aberto");
		}
		if (novaData == null) {
			throw RegrasAgendamento.regra("Informe a nova data");
		}
		if (motivo == null || motivo.isBlank()) {
			throw RegrasAgendamento.regra("Informe o motivo do reagendamento");
		}
		var zona = relogio.getZone();
		List<Conflitos.Aviso> avisos = List.of();
		String texto;
		if (a.getTipo().ehPrazo()) {
			LocalDate antes = a.getPrazoInterno();
			if (a.getPrazoFatal() != null && novaData.isAfter(a.getPrazoFatal())) {
				throw RegrasAgendamento.regra("A nova data nao pode passar do prazo fatal (" + a.getPrazoFatal().format(D) + ")");
			}
			a.reagendarInterno(novaData);
			texto = "Reagendado: data de trabalho de " + antes.format(D) + " para " + novaData.format(D);
		} else {
			if (novaHora == null) {
				throw RegrasAgendamento.regra("Informe a nova hora");
			}
			Instant anterior = a.getInicioEm();
			Instant novo = novaData.atTime(novaHora).atZone(zona).toInstant();
			a.reagendarCompromisso(novo);
			int duracao = a.getDuracaoMin() == null ? CompromissoService.DURACAO_PADRAO_AUDIENCIA_MIN : a.getDuracaoMin();
			Long advogado = a.getTipo() == TipoAgendamento.ATD ? a.getAdvogadoAtendenteId() : a.getResponsavelId();
			avisos = Conflitos.detectar(new Conflitos.Intervalo(a.getId(), a.getTipo(), advogado, novo, novo.plus(Duration.ofMinutes(duracao))),
					agendamentos.findCompromissosIniciandoEntre(List.of(TipoAgendamento.AUD, TipoAgendamento.ATD),
							novo.minus(Duration.ofHours(24)), novo.plus(Duration.ofMinutes(duracao))).stream()
							.map(e -> new Conflitos.Intervalo(e.getId(), e.getTipo(),
									e.getTipo() == TipoAgendamento.ATD ? e.getAdvogadoAtendenteId() : e.getResponsavelId(),
									e.getInicioEm(), e.getInicioEm().plus(Duration.ofMinutes(e.getDuracaoMin()))))
							.toList());
			texto = "Reagendado de " + anterior.atZone(zona).format(DH) + " para " + novo.atZone(zona).format(DH);
		}
		observacoes.save(new ObservacaoAgendamento(id, ator.id(), texto + ". Motivo: " + motivo.trim()));
		auditoria.registrar(ator.id(), "AGENDAMENTO_REAGENDADO", "agendamento", String.valueOf(id), null);
		return new Reagendado(AgendaItemDto.de(a, LocalDate.now(relogio), zona), avisos);
	}
}

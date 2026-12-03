package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioDto;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import br.com.crispimcampos.gestao.contas.UsuarioService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Alteracao em massa (somente socias): trocar o responsavel e/ou reagendar varios itens em aberto de uma vez, com um
 * motivo unico. Tudo ou nada: se um item nao puder mudar, nenhum muda e a mensagem diz qual. Reagendar reaproveita a
 * regra do reagendamento individual (prazo so muda a data de trabalho, nunca depois do fatal; AUD/ATD mantem a hora).
 * Cada item ganha observacao (historico imutavel) com o motivo.
 */
@Service
public class AlteracaoEmMassaService {

	static final int MAXIMO_ITENS = 200;
	private static final Set<StatusAgendamento> ABERTOS = Set.of(StatusAgendamento.AGUARDANDO_CONFERENCIA_PRAZO,
			StatusAgendamento.PENDENTE, StatusAgendamento.DEVOLVIDO);

	public record Resultado(List<AgendaItemDto> itens, List<Conflitos.Aviso> avisos) {
	}

	private final RegrasAgendamento regras;
	private final ReagendamentoService reagendamento;
	private final ObservacaoRepository observacoes;
	private final UsuarioService usuarios;
	private final AuditoriaService auditoria;
	private final Clock relogio;

	AlteracaoEmMassaService(RegrasAgendamento regras, ReagendamentoService reagendamento, ObservacaoRepository observacoes,
			UsuarioService usuarios, AuditoriaService auditoria, Clock relogio) {
		this.regras = regras;
		this.reagendamento = reagendamento;
		this.observacoes = observacoes;
		this.usuarios = usuarios;
		this.auditoria = auditoria;
		this.relogio = relogio;
	}

	@Transactional
	public Resultado aplicar(UsuarioLogado ator, List<Long> ids, Long responsavelId, LocalDate novaData, String motivo) {
		if (ator.perfil() != Perfil.SOCIA) {
			throw RegrasAgendamento.proibido("Somente socias fazem alteracao em massa");
		}
		Set<Long> unicos = new LinkedHashSet<>(ids == null ? List.of() : ids);
		unicos.remove(null);
		if (unicos.isEmpty()) {
			throw RegrasAgendamento.regra("Escolha ao menos um item");
		}
		if (unicos.size() > MAXIMO_ITENS) {
			throw RegrasAgendamento.regra("No maximo " + MAXIMO_ITENS + " itens por vez");
		}
		if (responsavelId == null && novaData == null) {
			throw RegrasAgendamento.regra("Escolha o novo responsavel ou a nova data");
		}
		if (motivo == null || motivo.isBlank()) {
			throw RegrasAgendamento.regra("Informe o motivo");
		}
		String m = motivo.trim();
		UsuarioDto novo = responsavelId == null ? null : regras.validarResponsavel(ator, responsavelId);
		var zona = relogio.getZone();
		List<Conflitos.Aviso> avisos = new ArrayList<>();
		List<AgendaItemDto> alterados = new ArrayList<>();
		for (Long id : unicos) {
			Agendamento a = regras.obterVisivel(ator, id);
			if (!ABERTOS.contains(a.getStatus())) {
				throw RegrasAgendamento.regra("Item " + id + ": so e possivel alterar item em aberto");
			}
			if (novo != null && !novo.id().equals(a.getResponsavelId())) {
				String antes = nome(a.getResponsavelId());
				a.atribuir(novo.id());
				observacoes.save(new ObservacaoAgendamento(id, ator.id(),
						"Responsavel alterado de " + antes + " para " + novo.nome() + " (alteracao em massa). Motivo: " + m));
				auditoria.registrar(ator.id(), "AGENDAMENTO_RESPONSAVEL_ALTERADO", "agendamento", String.valueOf(id), null);
			}
			if (novaData != null) {
				LocalTime hora = a.getInicioEm() == null ? null : a.getInicioEm().atZone(zona).toLocalTime();
				try {
					avisos.addAll(reagendamento.reagendar(ator, id, novaData, hora, m + " (alteracao em massa)").avisos());
				} catch (RegraDeAgendaException e) {
					throw RegrasAgendamento.regra("Item " + id + ": " + e.getMessage());
				}
			}
			alterados.add(AgendaItemDto.de(a, LocalDate.now(relogio), zona));
		}
		return new Resultado(alterados, avisos);
	}

	private String nome(Long usuarioId) {
		try {
			return usuarios.buscar(usuarioId).nome();
		} catch (RuntimeException e) {
			return "#" + usuarioId;
		}
	}
}

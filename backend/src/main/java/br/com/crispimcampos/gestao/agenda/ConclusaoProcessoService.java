package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.cadastros.CadastroService;
import br.com.crispimcampos.gestao.cadastros.ProcessoDto;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Conclusao do processo: ele sai da agenda e passa a constar nos relatorios como concluido. So conclui quem pode
 * (socia ou advogado titular, conferido pelo cadastro) e sem prazo ou audiencia em aberto: o aviso diz o que falta.
 */
@Service
public class ConclusaoProcessoService {

	private static final Set<StatusAgendamento> ABERTOS = Set.of(StatusAgendamento.AGUARDANDO_CONFERENCIA_PRAZO,
			StatusAgendamento.PENDENTE, StatusAgendamento.DEVOLVIDO);

	private final AgendamentoRepository agendamentos;
	private final CadastroService cadastros;
	private final Clock relogio;

	ConclusaoProcessoService(AgendamentoRepository agendamentos, CadastroService cadastros, Clock relogio) {
		this.agendamentos = agendamentos;
		this.cadastros = cadastros;
		this.relogio = relogio;
	}

	@Transactional
	public ProcessoDto concluir(UsuarioLogado usuario, Long processoId) {
		cadastros.buscarProcesso(usuario, processoId); // visibilidade: sem acesso responde como inexistente
		List<Agendamento> abertos = agendamentos.findByProcessoIdAndStatusIn(processoId, ABERTOS);
		if (!abertos.isEmpty()) {
			String lista = abertos.stream().map(a -> a.getTipo().name() + (a.getDescricao() == null || a.getDescricao().isBlank() ? "" : " (" + a.getDescricao() + ")"))
					.limit(5).reduce((x, y) -> x + ", " + y).orElse("");
			throw RegrasAgendamento.regra("Ha " + abertos.size() + " item(ns) em aberto neste processo: " + lista
					+ ". Finalize-os antes de concluir o processo.");
		}
		return cadastros.concluirProcesso(usuario, processoId, Instant.now(relogio));
	}

	@Transactional
	public ProcessoDto reabrir(UsuarioLogado usuario, Long processoId) {
		return cadastros.reabrirProcesso(usuario, processoId);
	}
}

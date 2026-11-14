package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import br.com.crispimcampos.gestao.agenda.LinhaDoTempo.Evento;
import br.com.crispimcampos.gestao.agenda.LinhaDoTempo.TipoEvento;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Linha do tempo do processo de um agendamento: junta, so de leitura, o que ja existe (itens, conferencias,
 * observacoes e anexos). Respeita a visibilidade do escopo AGENDAMENTO item a item; o que o usuario nao enxerga
 * nao entra. Publicacoes ficam no modulo de captura e sao juntadas pela tela.
 */
@Service
public class LinhaDoTempoService {

	private final AgendamentoRepository agendamentos;
	private final ConferenciaRepository conferencias;
	private final ObservacaoRepository observacoes;
	private final AnexoRepository anexos;
	private final NotaProcessoRepository notas;
	private final RegrasAgendamento regras;
	private final AuditoriaService auditoria;
	private final Clock relogio;

	LinhaDoTempoService(AgendamentoRepository agendamentos, ConferenciaRepository conferencias,
			ObservacaoRepository observacoes, AnexoRepository anexos, NotaProcessoRepository notas,
			RegrasAgendamento regras, AuditoriaService auditoria, Clock relogio) {
		this.agendamentos = agendamentos;
		this.conferencias = conferencias;
		this.observacoes = observacoes;
		this.anexos = anexos;
		this.notas = notas;
		this.regras = regras;
		this.auditoria = auditoria;
		this.relogio = relogio;
	}

	@Transactional(readOnly = true)
	public LinhaDoTempo montar(UsuarioLogado usuario, Long agendamentoId) {
		Agendamento base = regras.obterVisivel(usuario, agendamentoId);
		List<Agendamento> todos = base.getProcessoId() == null ? List.of(base)
				: agendamentos.findByProcessoIdOrderByIdAsc(base.getProcessoId()).stream()
						.filter(a -> regras.visivel(usuario, a)).toList();
		LocalDate hoje = LocalDate.now(relogio);
		var zona = relogio.getZone();
		List<AgendaItemDto> itens = todos.stream().map(a -> AgendaItemDto.de(a, hoje, zona)).toList();
		List<Evento> eventos = new ArrayList<>();
		for (Agendamento a : todos) {
			String nome = rotulo(a);
			if (a.getCriadoEm() != null) {
				eventos.add(new Evento(TipoEvento.LANCADO, a.getCriadoEm(),
						(a.getTipo().ehPrazo() ? "Prazo lancado: " : "Marcado: ") + nome, null, a.getCriadoPor(), a.getId()));
			}
			if (a.getConferidoEm() != null) {
				eventos.add(new Evento(TipoEvento.PRAZO_CONFERIDO, a.getConferidoEm(), "Contagem do prazo conferida: " + nome,
						null, a.getConferidoPor(), a.getId()));
			}
			if (a.getFinalizadoEm() != null) {
				eventos.add(new Evento(TipoEvento.FINALIZADO, a.getFinalizadoEm(), "Finalizado: " + nome, null,
						a.getFinalizadoPor(), a.getId()));
			}
			for (Conferencia c : conferencias.findByAgendamentoIdOrderByIdAsc(a.getId())) {
				boolean devolvido = c.getResultado() == Conferencia.Resultado.DEVOLVIDO;
				String etapa = c.getEtapa() == Conferencia.Etapa.SUPERVISOR ? "supervisor" : "socias";
				eventos.add(new Evento(devolvido ? TipoEvento.DEVOLVIDO : TipoEvento.CONFERIDO, c.getCriadoEm(),
						(devolvido ? "Devolvido pelo " : "Conferido pelo ") + etapa + ": " + nome, c.getMotivo(),
						c.getUsuarioId(), a.getId()));
			}
			for (ObservacaoAgendamento o : observacoes.findByAgendamentoIdOrderByIdAsc(a.getId())) {
				eventos.add(new Evento(TipoEvento.OBSERVACAO, o.getCriadoEm(), "Observacao: " + nome, o.getTexto(),
						o.getAutorId(), a.getId()));
			}
			for (Anexo x : anexos.findByAgendamentoIdOrderByIdAsc(a.getId())) {
				eventos.add(new Evento(TipoEvento.ANEXO, x.getCriadoEm(), "Anexo: " + x.getNomeOriginal(), nome,
						x.getAutorId(), a.getId()));
			}
		}
		if (base.getProcessoId() != null) {
			for (NotaProcesso n : notas.findByProcessoIdOrderByIdAsc(base.getProcessoId())) {
				eventos.add(new Evento(TipoEvento.NOTA, n.getCriadoEm(), "Anotacao sobre o processo", n.getTexto(),
						n.getAutorId(), base.getId()));
			}
		}
		eventos.removeIf(e -> e.quando() == null);
		eventos.sort(Comparator.comparing(Evento::quando).reversed());
		return new LinhaDoTempo(agendamentoId, base.getProcessoId(), itens, eventos);
	}

	/** Anota no processo o que ja foi feito. Quem ve algum item do processo na agenda pode anotar e ler. */
	@Transactional
	public void anotar(UsuarioLogado usuario, Long agendamentoId, String texto) {
		Agendamento base = regras.obterVisivel(usuario, agendamentoId);
		if (base.getProcessoId() == null) {
			throw RegrasAgendamento.regra("Este item nao esta ligado a um processo; use a observacao do item");
		}
		if (texto == null || texto.isBlank()) {
			throw RegrasAgendamento.regra("A anotacao nao pode ser vazia");
		}
		if (texto.length() > ObservacaoService.TEXTO_MAXIMO) {
			throw RegrasAgendamento.regra("Anotacao longa demais");
		}
		notas.save(new NotaProcesso(base.getProcessoId(), usuario.id(), texto.trim()));
		auditoria.registrar(usuario.id(), "NOTA_PROCESSO_ADICIONADA", "processo", String.valueOf(base.getProcessoId()), null);
	}

	private static String rotulo(Agendamento a) {
		String d = a.getDescricao();
		return d == null || d.isBlank() ? a.getTipo().name() : d;
	}
}

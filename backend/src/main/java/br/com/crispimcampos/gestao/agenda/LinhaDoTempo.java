package br.com.crispimcampos.gestao.agenda;

import java.time.Instant;
import java.util.List;

/**
 * Historico de um processo na agenda: todos os itens (qualquer situacao) visiveis ao usuario e os fatos ja
 * ocorridos (lancamento, conferencias, finalizacao, observacoes, anexos). Marcos futuros saem dos proprios itens.
 */
public record LinhaDoTempo(Long agendamentoId, Long processoId, List<AgendaItemDto> itens, List<Evento> eventos) {

	public enum TipoEvento {
		LANCADO, PRAZO_CONFERIDO, FINALIZADO, CONFERIDO, DEVOLVIDO, OBSERVACAO, ANEXO, NOTA
	}

	public record Evento(TipoEvento tipo, Instant quando, String titulo, String detalhe, Long autorId,
			Long agendamentoId) {
	}
}

package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Providencia: o que deve ser feito neste agendamento. Quem resolve (o responsavel) ou uma socia escreve; cada mudanca
 * tambem entra nas observacoes (historico imutavel), entao a linha do tempo mostra quem definiu o que e quando.
 */
@Service
public class ProvidenciaService {

	static final int TEXTO_MAXIMO = 2000;

	private final RegrasAgendamento regras;
	private final ObservacaoRepository observacoes;
	private final AuditoriaService auditoria;
	private final Clock relogio;

	ProvidenciaService(RegrasAgendamento regras, ObservacaoRepository observacoes, AuditoriaService auditoria, Clock relogio) {
		this.regras = regras;
		this.observacoes = observacoes;
		this.auditoria = auditoria;
		this.relogio = relogio;
	}

	@Transactional
	public AgendaItemDto definir(UsuarioLogado ator, Long id, String texto) {
		Agendamento a = regras.obterVisivel(ator, id);
		if (ator.perfil() != Perfil.SOCIA && !ator.id().equals(a.getResponsavelId())) {
			throw RegrasAgendamento.proibido("Somente o responsavel (ou uma socia) define a providencia");
		}
		String limpo = texto == null ? "" : texto.trim();
		if (limpo.length() > TEXTO_MAXIMO) {
			throw RegrasAgendamento.regra("Providencia longa demais");
		}
		if (limpo.equals(a.getProvidencia() == null ? "" : a.getProvidencia())) {
			return AgendaItemDto.de(a, LocalDate.now(relogio), relogio.getZone());
		}
		a.definirProvidencia(limpo.isEmpty() ? null : limpo);
		observacoes.save(new ObservacaoAgendamento(id, ator.id(), limpo.isEmpty() ? "Providencia removida" : "Providencia definida: " + limpo));
		auditoria.registrar(ator.id(), "PROVIDENCIA_DEFINIDA", "agendamento", String.valueOf(id), null);
		return AgendaItemDto.de(a, LocalDate.now(relogio), relogio.getZone());
	}
}

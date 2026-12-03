package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.cadastros.EtiquetaService;
import br.com.crispimcampos.gestao.cadastros.RegraDeCadastroException;
import br.com.crispimcampos.gestao.contas.Perfil;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Etiquetas de uma tarefa: quem resolve (responsavel) ou uma socia marca, como na providencia. */
@Service
public class EtiquetaAgendamentoService {

	private final RegrasAgendamento regras;
	private final EtiquetaService etiquetas;
	private final AuditoriaService auditoria;
	private final Clock relogio;

	EtiquetaAgendamentoService(RegrasAgendamento regras, EtiquetaService etiquetas, AuditoriaService auditoria, Clock relogio) {
		this.regras = regras;
		this.etiquetas = etiquetas;
		this.auditoria = auditoria;
		this.relogio = relogio;
	}

	@Transactional
	public AgendaItemDto definir(UsuarioLogado ator, Long id, Collection<Long> pedidas) {
		Agendamento a = regras.obterVisivel(ator, id);
		if (ator.perfil() != Perfil.SOCIA && !ator.id().equals(a.getResponsavelId())) {
			throw RegrasAgendamento.proibido("Somente o responsavel (ou uma socia) marca etiquetas na tarefa");
		}
		try {
			a.definirEtiquetas(etiquetas.validarAtribuicao(pedidas, a.getEtiquetaIds()));
		} catch (RegraDeCadastroException e) {
			throw RegrasAgendamento.regra(e.getMessage());
		}
		auditoria.registrar(ator.id(), "AGENDAMENTO_ETIQUETADO", "agendamento", String.valueOf(id), null);
		return AgendaItemDto.de(a, LocalDate.now(relogio), relogio.getZone());
	}
}

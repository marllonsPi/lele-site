package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.cadastros.ProcessoDto;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ConclusaoProcessoController {

	private final ConclusaoProcessoService servico;

	ConclusaoProcessoController(ConclusaoProcessoService servico) {
		this.servico = servico;
	}

	@PostMapping("/api/processos/{id}/concluir")
	ProcessoDto concluir(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id) {
		return servico.concluir(u, id);
	}

	@PostMapping("/api/processos/{id}/reabrir")
	ProcessoDto reabrir(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id) {
		return servico.reabrir(u, id);
	}
}

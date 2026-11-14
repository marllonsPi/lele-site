package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProvidenciaController {

	record Providencia(@Size(max = ProvidenciaService.TEXTO_MAXIMO) String texto) {
	}

	private final ProvidenciaService servico;

	ProvidenciaController(ProvidenciaService servico) {
		this.servico = servico;
	}

	@PutMapping("/api/agendamentos/{id}/providencia")
	AgendaItemDto definir(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id, @Valid @RequestBody Providencia d) {
		return servico.definir(u, id, d.texto());
	}
}

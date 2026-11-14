package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LinhaDoTempoController {

	record NovaNota(@NotBlank @Size(max = ObservacaoService.TEXTO_MAXIMO) String texto) {
	}

	private final LinhaDoTempoService servico;

	LinhaDoTempoController(LinhaDoTempoService servico) {
		this.servico = servico;
	}

	@GetMapping("/api/agendamentos/{id}/linha-do-tempo")
	LinhaDoTempo linhaDoTempo(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id) {
		return servico.montar(u, id);
	}

	@PostMapping("/api/agendamentos/{id}/notas-do-processo")
	@ResponseStatus(HttpStatus.CREATED)
	LinhaDoTempo anotar(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id, @Valid @RequestBody NovaNota n) {
		servico.anotar(u, id, n.texto());
		return servico.montar(u, id);
	}
}

package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ReagendamentoController {

	record Reagendar(@NotNull LocalDate data, LocalTime hora, @NotBlank @Size(max = 500) String motivo) {
	}

	private final ReagendamentoService servico;

	ReagendamentoController(ReagendamentoService servico) {
		this.servico = servico;
	}

	@PostMapping("/api/agendamentos/{id}/reagendar")
	ReagendamentoService.Reagendado reagendar(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id,
			@Valid @RequestBody Reagendar d) {
		return servico.reagendar(u, id, d.data(), d.hora(), d.motivo());
	}
}

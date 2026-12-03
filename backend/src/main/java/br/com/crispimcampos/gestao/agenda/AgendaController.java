package br.com.crispimcampos.gestao.agenda;

import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AgendaController {

	record NovoCompromisso(@NotNull TipoAgendamento tipo, Long processoId, Long clienteId,
			@Size(max = 300) String descricao, @NotNull Long responsavelId, boolean urgente,
			@NotNull LocalDateTime inicio, Integer duracaoMin, @NotNull Modalidade modalidade,
			@Size(max = 300) String localOuLink) {
	}

	private final AgendaService agenda;
	private final CompromissoService compromissos;
	private final AlteracaoEmMassaService emMassa;
	private final EtiquetaAgendamentoService etiquetas;

	AgendaController(AgendaService agenda, CompromissoService compromissos, AlteracaoEmMassaService emMassa,
			EtiquetaAgendamentoService etiquetas) {
		this.agenda = agenda;
		this.compromissos = compromissos;
		this.emMassa = emMassa;
		this.etiquetas = etiquetas;
	}

	record EmMassa(@NotNull @Size(min = 1, max = AlteracaoEmMassaService.MAXIMO_ITENS) List<Long> ids, Long responsavelId,
			LocalDate data, @NotBlank @Size(max = 500) String motivo) {
	}

	record Etiquetas(@NotNull @Size(max = 10) List<Long> etiquetaIds) {
	}

	@GetMapping("/api/agenda")
	List<AgendaItemDto> agenda(@AuthenticationPrincipal UsuarioLogado u, @RequestParam(required = false) Long usuarioId,
			@RequestParam(required = false) LocalDate de, @RequestParam(required = false) LocalDate ate,
			@RequestParam(defaultValue = "false") boolean equipe) {
		return agenda.agenda(u, usuarioId, de, ate, equipe);
	}

	@PostMapping("/api/agendamentos/em-massa")
	AlteracaoEmMassaService.Resultado emMassa(@AuthenticationPrincipal UsuarioLogado u, @Valid @RequestBody EmMassa d) {
		return emMassa.aplicar(u, d.ids(), d.responsavelId(), d.data(), d.motivo());
	}

	@PutMapping("/api/agendamentos/{id}/etiquetas")
	AgendaItemDto etiquetar(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id, @Valid @RequestBody Etiquetas d) {
		return etiquetas.definir(u, id, d.etiquetaIds());
	}

	@PostMapping("/api/compromissos")
	@ResponseStatus(HttpStatus.CREATED)
	CompromissoService.Marcado marcar(@AuthenticationPrincipal UsuarioLogado u, @Valid @RequestBody NovoCompromisso d) {
		return compromissos.marcar(u, d.tipo(), d.processoId(), d.clienteId(), d.descricao(), d.responsavelId(),
				d.urgente(), d.inicio(), d.duracaoMin(), d.modalidade(), d.localOuLink());
	}
}

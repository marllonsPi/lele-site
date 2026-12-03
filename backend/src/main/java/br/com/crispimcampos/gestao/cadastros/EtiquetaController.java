package br.com.crispimcampos.gestao.cadastros;

import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
class EtiquetaController {

	record DadosEtiqueta(@NotBlank @Size(max = 40) String nome, @NotBlank @Size(max = 7) String cor, Boolean ativo) {
	}

	record Ids(@NotNull @Size(max = 10) List<Long> etiquetaIds) {
	}

	private final EtiquetaService etiquetas;

	EtiquetaController(EtiquetaService etiquetas) {
		this.etiquetas = etiquetas;
	}

	@GetMapping("/api/etiquetas")
	List<EtiquetaDto> listar() {
		return etiquetas.listar();
	}

	@PostMapping("/api/etiquetas")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasRole('SOCIA')")
	EtiquetaDto criar(@AuthenticationPrincipal UsuarioLogado u, @Valid @RequestBody DadosEtiqueta d) {
		return etiquetas.criar(u.id(), d.nome(), d.cor());
	}

	@PutMapping("/api/etiquetas/{id}")
	@PreAuthorize("hasRole('SOCIA')")
	EtiquetaDto atualizar(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id, @Valid @RequestBody DadosEtiqueta d) {
		return etiquetas.atualizar(u.id(), id, d.nome(), d.cor(), d.ativo() == null || d.ativo());
	}

	/** Marcadores do processo: decisao das socias (como os demais dados do processo). */
	@PutMapping("/api/processos/{id}/etiquetas")
	@PreAuthorize("hasRole('SOCIA')")
	ProcessoDto etiquetarProcesso(@AuthenticationPrincipal UsuarioLogado u, @PathVariable Long id, @Valid @RequestBody Ids d) {
		return etiquetas.etiquetarProcesso(u, id, d.etiquetaIds());
	}

	@ExceptionHandler(RegraDeCadastroException.class)
	ProblemDetail regra(RegraDeCadastroException e) {
		return ProblemDetail.forStatusAndDetail(e.isConflito() ? HttpStatus.CONFLICT : HttpStatus.UNPROCESSABLE_ENTITY,
				e.getMessage());
	}

	@ExceptionHandler(CadastroNaoEncontradoException.class)
	ProblemDetail naoEncontrado(CadastroNaoEncontradoException e) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
	}
}

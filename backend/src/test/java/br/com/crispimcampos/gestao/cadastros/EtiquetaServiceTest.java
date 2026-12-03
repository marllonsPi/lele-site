package br.com.crispimcampos.gestao.cadastros;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class EtiquetaServiceTest {

	EtiquetaRepository repo = mock(EtiquetaRepository.class);
	EtiquetaService servico = new EtiquetaService(repo, mock(CadastroService.class), mock(AuditoriaService.class));

	Etiqueta etiqueta(long id, String nome, boolean ativo) {
		Etiqueta e = new Etiqueta(nome, "#2563eb");
		ReflectionTestUtils.setField(e, "id", id);
		ReflectionTestUtils.setField(e, "ativo", ativo);
		return e;
	}

	@Test
	void validaNomeUnicoECor() {
		when(repo.findByNomeIgnoreCase("Sensível")).thenReturn(Optional.of(etiqueta(2, "Sensível", true)));
		when(repo.findByNomeIgnoreCase("Nova")).thenReturn(Optional.empty());
		when(repo.save(any())).thenAnswer(i -> i.getArgument(0));
		assertThatThrownBy(() -> servico.criar(1L, "Sensível", "#000000")).hasMessageContaining("Ja existe");
		assertThatThrownBy(() -> servico.criar(1L, "Nova", "vermelho")).hasMessageContaining("Cor");
		assertThatThrownBy(() -> servico.criar(1L, "  ", "#000000")).hasMessageContaining("nome");
		assertThat(servico.criar(1L, " Nova ", "#AABBCC").cor()).isEqualTo("#aabbcc");
	}

	@Test
	void desativadaSoContinuaOndeJaEstava() {
		when(repo.findAllById(any())).thenAnswer(i -> {
			Iterable<Long> ids = i.getArgument(0);
			List<Etiqueta> r = new java.util.ArrayList<>();
			ids.forEach(id -> { if (id <= 3) r.add(etiqueta(id, "E" + id, id != 3)); });
			return r;
		});
		assertThat(servico.validarAtribuicao(List.of(1L, 2L), Set.of())).containsExactlyInAnyOrder(1L, 2L);
		assertThat(servico.validarAtribuicao(List.of(3L), Set.of(3L))).containsExactly(3L);
		assertThatThrownBy(() -> servico.validarAtribuicao(List.of(3L), Set.of())).hasMessageContaining("desativada");
		assertThatThrownBy(() -> servico.validarAtribuicao(List.of(9L), Set.of())).hasMessageContaining("nao encontrada");
	}
}

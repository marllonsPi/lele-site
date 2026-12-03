package br.com.crispimcampos.gestao.cadastros;

import br.com.crispimcampos.gestao.auditoria.AuditoriaService;
import br.com.crispimcampos.gestao.contas.UsuarioLogado;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Catalogo de etiquetas (marcadores de processos e agendamentos). Somente socias cadastram e editam (o controller
 * restringe); todos leem. Nada e apagado: desativar tira a etiqueta dos combos, mas quem ja a tem continua mostrando.
 */
@Service
public class EtiquetaService {

	static final int MAXIMO_POR_ITEM = 10;
	private static final Pattern COR = Pattern.compile("^#[0-9a-fA-F]{6}$");

	private final EtiquetaRepository etiquetas;
	private final CadastroService cadastros;
	private final AuditoriaService auditoria;

	EtiquetaService(EtiquetaRepository etiquetas, CadastroService cadastros, AuditoriaService auditoria) {
		this.etiquetas = etiquetas;
		this.cadastros = cadastros;
		this.auditoria = auditoria;
	}

	/** Marcadores do processo (so socias, pelo controller). */
	@Transactional
	public ProcessoDto etiquetarProcesso(UsuarioLogado ator, Long processoId, Collection<Long> pedidas) {
		Set<Long> ids = validarAtribuicao(pedidas, cadastros.etiquetasDoProcesso(ator, processoId));
		return cadastros.definirEtiquetas(ator, processoId, ids);
	}

	@Transactional(readOnly = true)
	public List<EtiquetaDto> listar() {
		return etiquetas.findAllByOrderByNomeAsc().stream().map(EtiquetaDto::de).toList();
	}

	@Transactional
	public EtiquetaDto criar(Long atorId, String nome, String cor) {
		String n = validarNome(nome, null);
		Etiqueta e = etiquetas.save(new Etiqueta(n, validarCor(cor)));
		auditoria.registrar(atorId, "ETIQUETA_CRIADA", "etiqueta", String.valueOf(e.getId()), null);
		return EtiquetaDto.de(e);
	}

	@Transactional
	public EtiquetaDto atualizar(Long atorId, Long id, String nome, String cor, boolean ativo) {
		Etiqueta e = etiquetas.findById(id).orElseThrow(() -> new CadastroNaoEncontradoException("Etiqueta nao encontrada"));
		e.atualizar(validarNome(nome, id), validarCor(cor), ativo);
		auditoria.registrar(atorId, "ETIQUETA_ALTERADA", "etiqueta", String.valueOf(id), null);
		return EtiquetaDto.de(e);
	}

	/**
	 * Uso entre modulos (agenda): confere os ids pedidos para um item. Etiqueta desativada so pode continuar onde ja
	 * estava ({@code atuais}); nova atribuicao exige etiqueta ativa.
	 */
	@Transactional(readOnly = true)
	public Set<Long> validarAtribuicao(Collection<Long> pedidas, Collection<Long> atuais) {
		Set<Long> ids = new HashSet<>(pedidas == null ? List.of() : pedidas);
		ids.remove(null);
		if (ids.size() > MAXIMO_POR_ITEM) {
			throw new RegraDeCadastroException("No maximo " + MAXIMO_POR_ITEM + " etiquetas por item", false);
		}
		var encontradas = etiquetas.findAllById(ids);
		if (encontradas.size() != ids.size()) {
			throw new RegraDeCadastroException("Etiqueta nao encontrada", false);
		}
		for (Etiqueta e : encontradas) {
			if (!e.isAtivo() && (atuais == null || !atuais.contains(e.getId()))) {
				throw new RegraDeCadastroException("A etiqueta " + e.getNome() + " esta desativada", false);
			}
		}
		return ids;
	}

	private String validarNome(String nome, Long id) {
		String n = nome == null ? "" : nome.trim();
		if (n.isEmpty() || n.length() > 40) {
			throw new RegraDeCadastroException("Informe um nome de ate 40 letras", false);
		}
		etiquetas.findByNomeIgnoreCase(n).filter(x -> !x.getId().equals(id)).ifPresent(x -> {
			throw new RegraDeCadastroException("Ja existe uma etiqueta com este nome", true);
		});
		return n;
	}

	private static String validarCor(String cor) {
		if (cor == null || !COR.matcher(cor).matches()) {
			throw new RegraDeCadastroException("Cor invalida (use #RRGGBB)", false);
		}
		return cor.toLowerCase();
	}
}

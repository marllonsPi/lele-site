import { computed, ref } from 'vue'
import { listarEtiquetas, type Etiqueta } from '../api/etiquetas'

/** Catalogo de etiquetas, carregado uma vez e compartilhado pelas telas. */
const etiquetas = ref<Etiqueta[]>([])
let carregado = false

async function carregar(forcar = false): Promise<void> {
  if (carregado && !forcar) {
    return
  }
  try {
    const r = await listarEtiquetas()
    etiquetas.value = Array.isArray(r) ? r : []
    carregado = true
  } catch {
    etiquetas.value = []
  }
}

export function useEtiquetas() {
  const porId = computed(() => new Map(etiquetas.value.map((e) => [e.id, e])))
  const ativas = computed(() => etiquetas.value.filter((e) => e.ativo))
  return {
    etiquetas,
    ativas,
    porId,
    carregar,
    /** Etiquetas de um item, na ordem do catalogo; ids desconhecidos sao ignorados. */
    de(ids: number[] | null | undefined): Etiqueta[] {
      if (!ids?.length) {
        return []
      }
      return etiquetas.value.filter((e) => ids.includes(e.id))
    },
  }
}

/** So para testes. */
export function _reiniciarEtiquetas() {
  etiquetas.value = []
  carregado = false
}

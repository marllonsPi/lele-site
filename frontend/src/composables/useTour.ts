import { computed, ref } from 'vue'
import type { Eu } from '../api/sessao'
import { passosPara, type Passo } from '../tour/passos'

const ativo = ref(false)
const indice = ref(0)
const passos = ref<Passo[]>([])

const chave = (eu: Eu) => `tour-visto-${eu.id}`

function lerVisto(eu: Eu): boolean {
  try {
    return localStorage.getItem(chave(eu)) === '1'
  } catch {
    return false
  }
}

function marcarVisto(eu: Eu): void {
  try {
    localStorage.setItem(chave(eu), '1')
  } catch {
    // sem armazenamento: o tour pode reaparecer no proximo acesso
  }
}

export function useTour() {
  const passo = computed(() => (ativo.value ? passos.value[indice.value] : undefined))
  const ultimo = computed(() => indice.value >= passos.value.length - 1)

  function iniciar(eu: Eu): void {
    passos.value = passosPara(eu)
    indice.value = 0
    ativo.value = passos.value.length > 0
  }

  /** Abre sozinho so no primeiro acesso de cada pessoa neste navegador. */
  function iniciarSePrimeiraVez(eu: Eu): void {
    if (!ativo.value && !lerVisto(eu)) iniciar(eu)
  }

  function encerrar(eu?: Eu | null): void {
    ativo.value = false
    if (eu) marcarVisto(eu)
  }

  function proximo(eu?: Eu | null): void {
    if (ultimo.value) encerrar(eu)
    else indice.value += 1
  }

  function anterior(): void {
    indice.value = Math.max(0, indice.value - 1)
  }

  return { ativo, indice, passos, passo, ultimo, iniciar, iniciarSePrimeiraVez, encerrar, proximo, anterior }
}

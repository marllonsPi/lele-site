import { computed, ref } from 'vue'
import { carregarAgenda, carregarProcessos, type ItemAgenda, type ProcessoResumo } from '../api/agenda'
import { listarPublicacoes, type Publicacao } from '../api/publicacoes'
import { agruparAgenda, movimentacaoPendente } from '../utils/agendaLinha'
import { hojeIso } from '../utils/datas'

/**
 * Estado unico da barra lateral de agenda (fica ao lado do menu principal em todas as telas) e do
 * formulario de agendar, que tambem abre a partir do detalhe do processo.
 */
const itens = ref<ItemAgenda[]>([])
const processos = ref<ProcessoResumo[]>([])
const publicacoes = ref<Publicacao[]>([])
const carregando = ref(false)
const erro = ref('')
const aviso = ref('')
/** Cada mudanca (agendar, finalizar, anotar) incrementa: o detalhe aberto recarrega a linha do tempo. */
const versao = ref(0)
const modal = ref<{ aberto: boolean; processoId: number | '' }>({ aberto: false, processoId: '' })
const recolhida = ref(lerRecolhida())

function lerRecolhida(): boolean {
  try {
    return localStorage.getItem('agenda-lateral-recolhida') === '1'
  } catch {
    return false
  }
}

async function carregar(usuarioId?: number) {
  carregando.value = true
  erro.value = ''
  try {
    const r = await carregarAgenda(usuarioId)
    itens.value = Array.isArray(r) ? r : []
  } catch {
    erro.value = 'Não foi possível carregar a agenda.'
  } finally {
    carregando.value = false
  }
  try {
    const pubs = await listarPublicacoes()
    publicacoes.value = Array.isArray(pubs) ? pubs : []
  } catch {
    publicacoes.value = []
  }
  if (processos.value.length === 0) {
    try {
      const p = await carregarProcessos()
      processos.value = Array.isArray(p) ? p : []
    } catch {
      /* perfil sem acesso a lista de processos: a agenda segue sem o nome do cliente */
    }
  }
}

export function useAgendaLateral() {
  const processoPorId = computed(() => new Map(processos.value.map((p) => [p.id, p])))
  const grupos = computed(() => agruparAgenda(itens.value, hojeIso()))
  /** Publicacoes da fila "A classificar" (so as socias classificam). */
  const aClassificar = computed(() => publicacoes.value.filter((p) => p.estado === 'A_CLASSIFICAR'))
  /** Processos com movimentacao ainda nao comunicada ao cliente. */
  const clientesParaAtualizar = computed(() =>
    processos.value
      .filter((p) => p.ativo && !p.concluidoEm)
      .map((p) => ({ processo: p, data: movimentacaoPendente(publicacoes.value, p.id, p.clienteAtualizadoEm) }))
      .filter((x): x is { processo: ProcessoResumo; data: string } => x.data !== null)
      .sort((a, b) => b.data.localeCompare(a.data)),
  )
  /** Itens que pedem atencao agora (vencidos + hoje): numero no botao do celular. */
  const urgentes = computed(() => grupos.value.vencidos.length + grupos.value.hoje.length)

  return {
    itens,
    processos,
    publicacoes,
    aClassificar,
    clientesParaAtualizar,
    processoPorId,
    grupos,
    urgentes,
    carregando,
    erro,
    aviso,
    versao,
    modal,
    recolhida,
    carregar,
    mudou: () => {
      versao.value++
    },
    abrirAgendar(processoId: number | '' = '') {
      modal.value = { aberto: true, processoId }
    },
    alternarRecolhida() {
      recolhida.value = !recolhida.value
      try {
        localStorage.setItem('agenda-lateral-recolhida', recolhida.value ? '1' : '0')
      } catch {
        /* sem armazenamento: so nao lembra */
      }
    },
  }
}

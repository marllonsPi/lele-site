<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { carregarTarefas, ROTULO_STATUS, ROTULO_TIPO, TIPOS_PRAZO, type ItemAgenda, type StatusAgendamento, type TipoAgendamento } from '../api/agenda'
import { ApiError } from '../api/http'
import { useAgendaLateral } from '../composables/useAgendaLateral'
import { useEtiquetas } from '../composables/useEtiquetas'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { iniciais, rotuloRelativo } from '../utils/agendaLinha'
import { diasDaSemana, fimDoMes, inicioDaSemana, inicioDoMes, nomeDoMes, rotuloSemana, somarDias, somarMeses } from '../utils/calendario'
import { formatarData, formatarHora, hojeIso } from '../utils/datas'
import { az } from '../utils/ordenacao'
import AlteracaoEmMassaModal from './AlteracaoEmMassaModal.vue'
import BolinhaTipo from './BolinhaTipo.vue'
import CalendarioAgenda from './CalendarioAgenda.vue'
import EtiquetasChips from './EtiquetasChips.vue'
import GerenciarEtiquetasModal from './GerenciarEtiquetasModal.vue'

/**
 * Tela de Tarefas (estilo "grid de tarefas" + calendario): periodo, filtros, total filtrado, lista ou calendario do
 * mes/semana, e (so socias) a agenda da equipe, a alteracao em massa e o cadastro de etiquetas. Clicar abre a ficha.
 */
const roteador = useRouter()
const { eu, temPerfil } = useSessao()
const { usuarios, nome, carregar: carregarUsuarios } = useUsuarios()
const { processoPorId, versao, abrirAgendar, carregar: carregarBarra, mudou } = useAgendaLateral()
const { ativas, carregar: carregarEtiquetas } = useEtiquetas()

const hoje = hojeIso()
const ehSocia = computed(() => temPerfil('SOCIA'))

type Visao = 'lista' | 'calendario'
type ModoCal = 'mes' | 'semana'
const visao = ref<Visao>(lerPreferencia('tarefas-visao', 'lista') as Visao)
const modoCal = ref<ModoCal>(lerPreferencia('tarefas-calendario', 'mes') as ModoCal)
const referencia = ref(hoje)
const de = ref(somarDias(hoje, -30))
const ate = ref(somarDias(hoje, 30))
/** 'eu' (a propria agenda), 'equipe' (socia: todos) ou o id de uma pessoa (socia). */
const quem = ref<'eu' | 'equipe' | number>('eu')

const itens = ref<ItemAgenda[]>([])
const carregando = ref(false)
const erro = ref('')
const aviso = ref('')

const filtrosAbertos = ref(false)
const busca = ref('')
const filtroTipo = ref<TipoAgendamento | ''>('')
const filtroStatus = ref<StatusAgendamento | ''>('')
const filtroEtiqueta = ref<number | ''>('')
const soUrgentes = ref(false)
const filtroResponsavel = ref<number | ''>('')

const emMassa = ref(false)
const marcados = ref<number[]>([])
const modalMassa = ref(false)
const modalEtiquetas = ref(false)

const TIPOS: TipoAgendamento[] = ['AUD', 'ATD', ...TIPOS_PRAZO]
const STATUS_ABERTOS: StatusAgendamento[] = ['PENDENTE', 'AGUARDANDO_CONFERENCIA_PRAZO', 'DEVOLVIDO']
const pessoas = computed(() => az((usuarios.value ?? []).filter((u) => u.ativo), (u) => u.nome))

function lerPreferencia(chave: string, padrao: string): string {
  try {
    return localStorage.getItem(chave) ?? padrao
  } catch {
    return padrao
  }
}

function gravarPreferencia(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    /* sem armazenamento: so nao lembra */
  }
}

/** Periodo efetivamente pedido ao servidor: o da lista ou o que o calendario mostra. */
const periodo = computed(() => {
  if (visao.value === 'lista') {
    return { de: de.value, ate: ate.value }
  }
  if (modoCal.value === 'semana') {
    const dias = diasDaSemana(referencia.value)
    return { de: dias[0]!, ate: dias[6]! }
  }
  return { de: inicioDaSemana(inicioDoMes(referencia.value)), ate: somarDias(inicioDaSemana(fimDoMes(referencia.value)), 6) }
})

const tituloCalendario = computed(() => (modoCal.value === 'mes' ? nomeDoMes(referencia.value) : rotuloSemana(referencia.value)))

function clienteDe(i: ItemAgenda): string {
  const p = i.processoId == null ? undefined : processoPorId.value.get(i.processoId)
  return p ? p.clienteNome : i.clienteId ? `Cliente #${i.clienteId}` : ''
}

function processoDe(i: ItemAgenda): string {
  const p = i.processoId == null ? undefined : processoPorId.value.get(i.processoId)
  return p?.numeroFormatado ?? ''
}

function rotuloCurto(i: ItemAgenda): string {
  return clienteDe(i) || i.descricao || ROTULO_TIPO[i.tipo]
}

const filtrados = computed(() => {
  const q = busca.value.trim().toLowerCase()
  return itens.value.filter((i) => {
    if (filtroTipo.value && i.tipo !== filtroTipo.value) return false
    if (filtroStatus.value && i.status !== filtroStatus.value) return false
    if (filtroEtiqueta.value !== '' && !(i.etiquetaIds ?? []).includes(filtroEtiqueta.value)) return false
    if (filtroResponsavel.value !== '' && i.responsavelId !== filtroResponsavel.value) return false
    if (soUrgentes.value && !i.urgente) return false
    if (!q) return true
    return `${i.descricao ?? ''} ${i.providencia ?? ''} ${ROTULO_TIPO[i.tipo]} ${clienteDe(i)} ${processoDe(i)}`.toLowerCase().includes(q)
  })
})

const totalFiltros = computed(
  () =>
    [filtroTipo.value, filtroStatus.value, filtroEtiqueta.value, filtroResponsavel.value, busca.value.trim()].filter((v) => v !== '').length +
    (soUrgentes.value ? 1 : 0),
)

function limparFiltros() {
  busca.value = ''
  filtroTipo.value = ''
  filtroStatus.value = ''
  filtroEtiqueta.value = ''
  filtroResponsavel.value = ''
  soUrgentes.value = false
}

async function carregar() {
  if (de.value > ate.value) {
    erro.value = 'A data inicial passa da final.'
    return
  }
  carregando.value = true
  erro.value = ''
  try {
    const p = periodo.value
    const r = await carregarTarefas({
      de: p.de,
      ate: p.ate,
      equipe: quem.value === 'equipe',
      usuarioId: typeof quem.value === 'number' ? quem.value : null,
    })
    itens.value = Array.isArray(r) ? r : []
    marcados.value = marcados.value.filter((id) => itens.value.some((i) => i.id === id))
  } catch (e) {
    itens.value = []
    erro.value = e instanceof ApiError && e.detalhe ? e.detalhe : 'Não foi possível carregar as tarefas.'
  } finally {
    carregando.value = false
  }
}

function atalho(dias: number, desde = 0) {
  de.value = somarDias(hoje, desde)
  ate.value = somarDias(hoje, dias)
}

function navegar(passo: number) {
  referencia.value = modoCal.value === 'mes' ? somarMeses(referencia.value, passo) : somarDias(referencia.value, 7 * passo)
}

function irParaDia(data: string) {
  referencia.value = data
  modoCal.value = 'semana'
}

function abrir(id: number) {
  void roteador.push({ name: 'agenda', params: { id } })
}

const todosMarcados = computed(() => filtrados.value.length > 0 && filtrados.value.every((i) => marcados.value.includes(i.id)))
function marcarTodos(v: boolean) {
  marcados.value = v ? filtrados.value.map((i) => i.id) : []
}
const itensMarcados = computed(() => itens.value.filter((i) => marcados.value.includes(i.id)))

async function aoAlterarEmMassa(msg: string) {
  modalMassa.value = false
  marcados.value = []
  aviso.value = msg
  await carregar()
  await carregarBarra()
  mudou()
}

watch(visao, (v) => gravarPreferencia('tarefas-visao', v))
watch(modoCal, (v) => gravarPreferencia('tarefas-calendario', v))
watch(emMassa, (v) => {
  if (!v) marcados.value = []
})
watch([periodo, quem], () => void carregar(), { deep: true })
watch(versao, () => void carregar())

onMounted(async () => {
  void carregarUsuarios()
  void carregarEtiquetas()
  await carregar()
})

defineExpose({ carregar })
</script>

<template>
  <section class="tarefas" aria-label="Tarefas">
    <div class="tarefas-barra">
      <div class="alternar" role="group" aria-label="Forma de ver">
        <button type="button" :class="{ ativo: visao === 'lista' }" :aria-pressed="visao === 'lista'" @click="visao = 'lista'">☰ Lista de tarefas</button>
        <button type="button" :class="{ ativo: visao === 'calendario' }" :aria-pressed="visao === 'calendario'" @click="visao = 'calendario'">📅 Calendário</button>
      </div>
      <button type="button" class="botao-secundario" :aria-expanded="filtrosAbertos" @click="filtrosAbertos = !filtrosAbertos">
        Filtros <span v-if="totalFiltros" class="contagem-filtro">{{ totalFiltros }}</span>
      </button>
      <div v-if="visao === 'lista'" class="tarefas-periodo">
        <input v-model="de" type="date" aria-label="De" />
        <span aria-hidden="true">–</span>
        <input v-model="ate" type="date" aria-label="Até" />
      </div>
      <label v-if="ehSocia" class="tarefas-quem">
        <span class="sr-only">Agenda de</span>
        <select v-model="quem" aria-label="Agenda de">
          <option value="eu">Minhas tarefas</option>
          <option value="equipe">Equipe (todos)</option>
          <option v-for="u in pessoas.filter((p) => p.id !== eu?.id)" :key="u.id" :value="u.id">{{ u.nome }}</option>
        </select>
      </label>
      <span class="tarefas-espaco"></span>
      <button v-if="ehSocia" type="button" class="botao-secundario" @click="modalEtiquetas = true">Etiquetas</button>
      <button type="button" class="botao-primario" @click="abrirAgendar()">+ Nova tarefa</button>
    </div>

    <div v-if="visao === 'lista'" class="tarefas-atalhos" aria-label="Atalhos de período">
      <button type="button" class="link-acao" @click="atalho(0, -30)">Vencidos e hoje</button>
      <button type="button" class="link-acao" @click="atalho(6, 0)">Próximos 7 dias</button>
      <button type="button" class="link-acao" @click="atalho(30, -30)">30 dias para trás e para frente</button>
      <button type="button" class="link-acao" @click="(de = inicioDoMes(hoje)), (ate = fimDoMes(hoje))">Este mês</button>
    </div>

    <fieldset v-if="filtrosAbertos" class="tarefas-filtros">
      <legend class="sr-only">Filtros</legend>
      <input v-model="busca" type="search" placeholder="Buscar cliente, processo ou providência" aria-label="Buscar nas tarefas" />
      <select v-model="filtroTipo" aria-label="Tipo">
        <option value="">Todos os tipos</option>
        <option v-for="t in TIPOS" :key="t" :value="t">{{ t }} · {{ ROTULO_TIPO[t] }}</option>
      </select>
      <select v-model="filtroStatus" aria-label="Situação">
        <option value="">Toda situação</option>
        <option v-for="s in STATUS_ABERTOS" :key="s" :value="s">{{ ROTULO_STATUS[s] }}</option>
      </select>
      <select v-model="filtroEtiqueta" aria-label="Etiqueta">
        <option value="">Toda etiqueta</option>
        <option v-for="e in ativas" :key="e.id" :value="e.id">{{ e.nome }}</option>
      </select>
      <select v-if="quem === 'equipe'" v-model="filtroResponsavel" aria-label="Responsável">
        <option value="">Todos os responsáveis</option>
        <option v-for="u in pessoas" :key="u.id" :value="u.id">{{ u.nome }}</option>
      </select>
      <label class="marcar"><input v-model="soUrgentes" type="checkbox" /> Só urgentes</label>
      <button v-if="totalFiltros" type="button" class="link-acao" @click="limparFiltros">Limpar filtros</button>
    </fieldset>

    <p v-if="aviso" class="ok" role="status">{{ aviso }}</p>
    <p v-if="erro" class="erro" role="alert">{{ erro }}</p>

    <div class="tarefas-contagem">
      <b>{{ filtrados.length }}</b> {{ filtrados.length === 1 ? 'tarefa filtrada' : 'tarefas filtradas' }}
      <span v-if="carregando" class="suave"> · carregando…</span>
      <label v-if="ehSocia && visao === 'lista'" class="marcar alteracao-massa">
        <input v-model="emMassa" type="checkbox" /> Alteração em massa
      </label>
      <button v-if="emMassa && marcados.length" type="button" class="botao-primario" @click="modalMassa = true">
        Alterar {{ marcados.length }} {{ marcados.length === 1 ? 'tarefa' : 'tarefas' }}
      </button>
    </div>

    <template v-if="visao === 'lista'">
      <p v-if="!carregando && filtrados.length === 0" class="vazio">Nenhuma tarefa neste período com estes filtros.</p>
      <div v-else class="tabela-rolavel">
        <table class="tabela-tarefas">
          <thead>
            <tr>
              <th v-if="emMassa" scope="col">
                <input type="checkbox" :checked="todosMarcados" aria-label="Marcar todas" @change="marcarTodos(($event.target as HTMLInputElement).checked)" />
              </th>
              <th scope="col">Tipo</th>
              <th scope="col">Data</th>
              <th scope="col">Cliente · processo</th>
              <th scope="col">Providência</th>
              <th scope="col">Prazo fatal</th>
              <th scope="col">Resp.</th>
              <th scope="col">Situação</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="i in filtrados"
              :key="i.id"
              class="linha-tarefa"
              :class="['sv-' + i.statusVisual, { marcada: marcados.includes(i.id) }]"
              tabindex="0"
              @click="emMassa ? null : abrir(i.id)"
              @keydown.enter="abrir(i.id)"
            >
              <td v-if="emMassa" @click.stop>
                <input v-model="marcados" type="checkbox" :value="i.id" :aria-label="'Marcar tarefa ' + i.id" />
              </td>
              <td><BolinhaTipo :tipo="i.tipo" /> <span v-if="i.urgente" class="urgente" title="Urgente">⚠</span></td>
              <td class="col-data">
                <b>{{ formatarData(i.data) }}</b><span v-if="i.hora" class="hora">{{ formatarHora(i.hora) }}</span>
                <small class="suave bloco">{{ rotuloRelativo(i.data, hoje) }}</small>
              </td>
              <td class="col-cliente">
                <b class="caixa-alta">{{ clienteDe(i) || '—' }}</b>
                <small class="suave bloco">{{ processoDe(i) || ROTULO_TIPO[i.tipo] }}</small>
                <EtiquetasChips :ids="i.etiquetaIds" />
              </td>
              <td class="texto-curto">{{ i.providencia || i.descricao || '—' }}</td>
              <td class="col-fatal" :class="i.prazoFatal ? 'fatal' : 'sem-fatal'">{{ i.prazoFatal ? formatarData(i.prazoFatal) : '—' }}</td>
              <td><span class="sigla" :title="nome(i.responsavelId)">{{ iniciais(nome(i.responsavelId)) }}</span></td>
              <td><span class="selo">{{ ROTULO_STATUS[i.status] }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template v-else>
      <div class="cal-navegacao">
        <button type="button" class="botao-secundario" aria-label="Anterior" @click="navegar(-1)">‹</button>
        <button type="button" class="botao-secundario" @click="referencia = hoje">Hoje</button>
        <button type="button" class="botao-secundario" aria-label="Próximo" @click="navegar(1)">›</button>
        <h2 class="cal-titulo">{{ tituloCalendario }}</h2>
        <div class="alternar" role="group" aria-label="Mês ou semana">
          <button type="button" :class="{ ativo: modoCal === 'mes' }" :aria-pressed="modoCal === 'mes'" @click="modoCal = 'mes'">Mês</button>
          <button type="button" :class="{ ativo: modoCal === 'semana' }" :aria-pressed="modoCal === 'semana'" @click="modoCal = 'semana'">Semana</button>
        </div>
      </div>
      <CalendarioAgenda :itens="filtrados" :modo="modoCal" :referencia="referencia" :hoje="hoje" :rotulo="rotuloCurto" @abrir="abrir" @dia="irParaDia" />
    </template>

    <AlteracaoEmMassaModal :aberto="modalMassa" :itens="itensMarcados" @fechar="modalMassa = false" @alterado="aoAlterarEmMassa" />
    <GerenciarEtiquetasModal v-if="ehSocia" :aberto="modalEtiquetas" @fechar="modalEtiquetas = false" />
  </section>
</template>

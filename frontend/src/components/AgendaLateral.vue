<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ROTULO_TIPO, TIPOS_PRAZO, type ItemAgenda, type TipoAgendamento } from '../api/agenda'
import BolinhaTipo from './BolinhaTipo.vue'
import EtiquetasChips from './EtiquetasChips.vue'
import { useEtiquetas } from '../composables/useEtiquetas'
import ClassificarPublicacaoModal from './ClassificarPublicacaoModal.vue'
import type { Publicacao } from '../api/publicacoes'
import { useAgendaLateral } from '../composables/useAgendaLateral'
import { agruparAgenda, agruparPorDia, iniciais, rotuloDia, rotuloRelativo, type Faixa } from '../utils/agendaLinha'
import { urlPdfInterno, urlXlsxInterno } from '../api/relatorios'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { az } from '../utils/ordenacao'
import { formatarData, formatarHora, hojeIso } from '../utils/datas'

/** Barra lateral de agenda: ao lado do menu principal; vencidos, hoje e proximos. Clicar abre o processo. */
defineProps<{ aberta?: boolean }>()
const emit = defineEmits<{ (e: 'fechar'): void }>()

const rota = useRoute()
const roteador = useRouter()
const { itens, processoPorId, carregando, erro, aviso, recolhida, aClassificar, clientesParaAtualizar, carregar, mudou, abrirAgendar, alternarRecolhida } = useAgendaLateral()
const classificando = ref<number | null>(null)

async function aoClassificar(msg: string) {
  classificando.value = null
  aviso.value = msg
  await carregar()
  mudou()
}

function abrirProcesso(processoId: number) {
  const primeiro = itens.value.find((i) => i.processoId === processoId)
  if (primeiro) {
    void roteador.push({ name: 'agenda', params: { id: primeiro.id } })
  } else {
    const p = processoPorId.value.get(processoId)
    void roteador.push({ path: '/processos', query: p ? { cliente: String(p.clienteId) } : {} })
  }
  emit('fechar')
}

function clienteDe(p: Publicacao): string {
  const proc = p.processoId == null ? undefined : processoPorId.value.get(p.processoId)
  return proc ? proc.clienteNome : 'Cliente não identificado'
}

const { eu, temPerfil } = useSessao()
const { usuarios, carregar: carregarUsuarios, nome } = useUsuarios()
const alvo = ref<number | null>(null)
const pessoas = computed(() => az((usuarios.value ?? []).filter((x) => x.ativo), (x) => x.nome))
const busca = ref('')
const filtroTipo = ref<TipoAgendamento | ''>('')
const hoje = hojeIso()
/** Exporta a agenda da pessoa em vista (a escolhida pela socia ou a propria): hoje, os proximos 7 dias e os vencidos. */
const filtrosExportar = computed(() => ({ de: hoje, ate: hojeIso(6), usuarioId: alvo.value ?? eu.value?.id ?? null }))
const hrefExcel = computed(() => urlXlsxInterno('AGENDA_SEMANA', filtrosExportar.value))
const hrefPdf = computed(() => urlPdfInterno('AGENDA_SEMANA', filtrosExportar.value))
const TIPOS: TipoAgendamento[] = ['AUD', 'ATD', ...TIPOS_PRAZO]

const FAIXAS: { chave: Faixa; titulo: string }[] = [
  { chave: 'vencidos', titulo: 'Vencidos' },
  { chave: 'hoje', titulo: 'Hoje' },
  { chave: 'proximos', titulo: 'Esta semana' },
  { chave: 'adiante', titulo: 'Mais adiante' },
]

/** Cada faixa vira uma ou mais secoes; a semana (proximos 7 dias) abre dia a dia. */
const secoes = computed(() =>
  FAIXAS.flatMap((f) => {
    const lista = grupos.value[f.chave]
    if (f.chave === 'proximos') {
      return agruparPorDia(lista).map((d) => ({ chave: f.chave, id: f.chave + d.data, titulo: rotuloDia(d.data), itens: d.itens }))
    }
    return [{ chave: f.chave, id: f.chave, titulo: f.titulo, itens: lista }]
  }),
)
const totalSemana = computed(() => grupos.value.proximos.length + grupos.value.hoje.length)

function quemDe(i: ItemAgenda): string {
  const p = i.processoId == null ? undefined : processoPorId.value.get(i.processoId)
  return p ? `${p.clienteNome} · ${p.numeroFormatado}` : i.clienteId ? `Cliente #${i.clienteId}` : ''
}

const grupos = computed(() => {
  const q = busca.value.trim().toLowerCase()
  const lista = itens.value.filter((i) => {
    if (filtroTipo.value && i.tipo !== filtroTipo.value) {
      return false
    }
    return !q || `${i.descricao ?? ''} ${ROTULO_TIPO[i.tipo]} ${quemDe(i)}`.toLowerCase().includes(q)
  })
  return agruparAgenda(lista, hoje)
})
const ativo = computed(() => Number(rota.params.id) || null)

function abrir(i: ItemAgenda) {
  void roteador.push({ name: 'agenda', params: { id: i.id } })
  emit('fechar')
}

onMounted(async () => {
  void useEtiquetas().carregar()
  void carregarUsuarios()
  await carregar()
})
</script>

<template>
  <aside class="agenda-lateral" :class="{ aberta, recolhida }" aria-label="Agenda: vencidos, hoje e próximos">
    <button type="button" class="agenda-aba" :aria-expanded="!recolhida" @click="alternarRecolhida">
      <span aria-hidden="true">{{ recolhida ? '»' : '«' }}</span>
      <span class="agenda-aba-texto">{{ recolhida ? 'Agenda' : 'Recolher' }}</span>
    </button>
    <div v-show="!recolhida || aberta" class="agenda-lateral-corpo">
      <div class="agenda-lateral-topo">
        <h2>Agenda</h2>
        <button type="button" class="botao-primario" @click="abrirAgendar()">+ Agendar</button>
      </div>
      <div class="agenda-exportar" aria-label="Exportar a agenda desta pessoa">
        <span class="suave">Exportar a semana:</span>
        <a class="botao-secundario como-botao" :href="hrefExcel" download>Excel</a>
        <a class="botao-secundario como-botao" :href="hrefPdf" target="_blank" rel="noopener">PDF</a>
      </div>
      <p v-if="aviso" class="ok" role="status">{{ aviso }}</p>
      <label v-if="temPerfil('SOCIA')" class="agenda-de">
        Ver agenda de
        <select v-model="alvo" @change="carregar(alvo ?? undefined)">
          <option :value="null">Minha agenda</option>
          <option v-for="u in pessoas" :key="u.id" :value="u.id">{{ u.nome }}</option>
        </select>
      </label>
      <input v-model="busca" type="search" placeholder="Buscar cliente ou processo" aria-label="Buscar na agenda" />
      <select v-model="filtroTipo" aria-label="Filtrar por tipo">
        <option value="">Todos os tipos</option>
        <option v-for="t in TIPOS" :key="t" :value="t">{{ ROTULO_TIPO[t] }}</option>
      </select>
      <p v-if="carregando && itens.length === 0" class="suave">Carregando...</p>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <p v-else-if="!carregando && itens.length === 0" class="suave">Nada na agenda.</p>
      <div v-if="clientesParaAtualizar.length" class="faixa-cliente">
        <h3>Atualizar cliente <span class="contagem">{{ clientesParaAtualizar.length }}</span></h3>
        <ul class="agenda-lista">
          <li v-for="c in clientesParaAtualizar" :key="c.processo.id">
            <button type="button" class="agenda-linha" @click="abrirProcesso(c.processo.id)">
              <span class="quando">{{ rotuloRelativo(c.data, hoje) }}</span>
              <b>📣 {{ c.processo.clienteNome }}</b>
              <small>Houve movimentação em {{ formatarData(c.data) }} · {{ c.processo.numeroFormatado }}</small>
            </button>
          </li>
        </ul>
      </div>
      <div v-if="temPerfil('SOCIA') && aClassificar.length" class="faixa-classificar">
        <h3>A classificar <span class="contagem">{{ aClassificar.length }}</span></h3>
        <ul class="agenda-lista">
          <li v-for="p in aClassificar" :key="p.id">
            <button type="button" class="agenda-linha" @click="classificando = p.id">
              <span class="quando">{{ formatarData(p.dataPublicacao) }}</span>
              <b>{{ clienteDe(p) }}</b>
              <small>{{ p.numeroFormatado || p.numeroProcesso }} · {{ p.resumo?.slice(0, 80) }}</small>
            </button>
            <ClassificarPublicacaoModal :publicacao="p" :aberto="classificando === p.id" @fechar="classificando = null" @classificada="aoClassificar" />
          </li>
        </ul>
      </div>
      <p v-if="itens.length" class="suave">{{ totalSemana }} compromisso(s) hoje e nos próximos 7 dias.</p>
      <div v-for="f in secoes" :key="f.id" :class="'faixa-' + f.chave">
        <h3>{{ f.titulo }} <span class="contagem">{{ f.itens.length }}</span></h3>
        <ul class="agenda-lista">
          <li v-for="i in f.itens" :key="i.id">
            <button type="button" class="agenda-linha" :class="{ ativa: ativo === i.id }" @click="abrir(i)">
              <span class="quando">{{ f.chave === 'hoje' || f.chave === 'proximos' ? formatarHora(i.hora) || '' : rotuloRelativo(i.data, hoje) }}</span>
              <BolinhaTipo :tipo="i.tipo" />
              <span v-if="i.urgente" class="urgente"><span aria-hidden="true">⚠</span></span>
              <b>{{ i.descricao || ROTULO_TIPO[i.tipo] }}</b>
              <small>{{ quemDe(i) }}</small>
              <small class="responsavel-sigla">Responsável: <b :title="nome(i.responsavelId)">{{ iniciais(nome(i.responsavelId)) }}</b></small>
              <small v-if="i.aguardandoConferenciaPrazo">⏳ aguarda conferência do prazo</small>
              <EtiquetasChips :ids="i.etiquetaIds" />
            </button>
          </li>
        </ul>
      </div>
      <p class="suave">Vencidos há mais de 30 dias saem desta lista (continuam em Prazos).</p>
    </div>
  </aside>
</template>

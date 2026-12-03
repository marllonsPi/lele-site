<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { carregarAgenda, carregarAgendaEquipe, carregarPendentesConferencia, ROTULO_TIPO, type ItemAgenda } from '../api/agenda'
import { carregarPainel, type Painel } from '../api/publicacoes'
import CartaoAgenda from '../components/CartaoAgenda.vue'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { formatarData, hojeIso } from '../utils/datas'
import { diasEntre, iniciais } from '../utils/agendaLinha'
import { useRouter } from 'vue-router'

const { eu } = useSessao()
const { carregar: carregarNomes, nome } = useUsuarios()
const roteador = useRouter()
/** Socia escolhe ver so as proprias tarefas ou as da equipe inteira. */
const visao = ref<'minhas' | 'equipe'>('minhas')
const ehSocia = computed(() => eu.value?.perfil === 'SOCIA')

const agenda = ref<ItemAgenda[]>([])
const pendentes = ref<ItemAgenda[]>([])
const painel = ref<Painel | null>(null)
const carregando = ref(true)

const hoje = hojeIso()
const saudacao = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
})
const primeiroNome = computed(() => (eu.value?.nome ?? '').split(' ')[0])
const dataExtenso = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

const abertos = computed(() => agenda.value.filter((i) => i.status !== 'CONFERIDO' && i.status !== 'FINALIZADO'))
const vencidos = computed(() => abertos.value.filter((i) => i.statusVisual === 'VERMELHO'))
const vencemHoje = computed(() => abertos.value.filter((i) => i.statusVisual === 'AMARELO'))
const compromissos = computed(() =>
  agenda.value
    .filter((i) => (i.tipo === 'AUD' || i.tipo === 'ATD') && i.data >= hoje && i.data <= hojeIso(14))
    .sort((a, b) => (a.data + (a.hora ?? '')).localeCompare(b.data + (b.hora ?? ''))),
)
const urgentes = computed(() => abertos.value.filter((i) => i.urgente))
/** O que merece atencao primeiro: atrasos, urgentes e o que vence hoje. */
const foco = computed(() => {
  const vistos = new Set<number>()
  return [...vencidos.value, ...urgentes.value, ...vencemHoje.value].filter((i) => !vistos.has(i.id) && vistos.add(i.id)).slice(0, 5)
})

/** Faixas de vencimento (dias corridos ate a data de trabalho), como no painel de tarefas. */
const emDias = (n: number) => abertos.value.filter((i) => diasEntre(hoje, i.data) === n)
const faixas = computed(() => [
  { chave: 'hoje', rotulo: 'Vence hoje', total: emDias(0).length },
  { chave: 'um', rotulo: 'Vence em 1 dia', total: emDias(1).length },
  { chave: 'dois', rotulo: 'Vence em 2 dias', total: emDias(2).length },
  { chave: 'tres', rotulo: 'Vence em 3 dias ou mais', total: abertos.value.filter((i) => diasEntre(hoje, i.data) >= 3).length },
])
const atrasadas = computed(() => [...vencidos.value].sort((a, b) => a.data.localeCompare(b.data)))

function abrirTarefa(id: number) {
  void roteador.push({ name: 'agenda', params: { id } })
}

async function carregarTarefas() {
  try {
    const r = visao.value === 'equipe' ? await carregarAgendaEquipe() : await carregarAgenda()
    agenda.value = Array.isArray(r) ? r : []
  } catch {
    agenda.value = []
  }
}

async function trocarVisao(v: 'minhas' | 'equipe') {
  visao.value = v
  carregando.value = true
  await carregarTarefas()
  carregando.value = false
}

const resumo = computed(() => {
  if (vencidos.value.length > 0) {
    return `Atenção: ${vencidos.value.length} item(ns) em atraso.`
  }
  if (vencemHoje.value.length > 0) {
    return `${vencemHoje.value.length} item(ns) vencem hoje.`
  }
  return 'Nada em atraso. Bom trabalho!'
})

onMounted(async () => {
  await carregarNomes()
  const [ag, pe, pa] = await Promise.allSettled([
    visao.value === 'equipe' ? carregarAgendaEquipe() : carregarAgenda(),
    carregarPendentesConferencia(),
    eu.value?.perfil === 'SOCIA' ? carregarPainel() : Promise.reject(new Error('sem painel')),
  ])
  agenda.value = ag.status === 'fulfilled' && Array.isArray(ag.value) ? ag.value : []
  pendentes.value = pe.status === 'fulfilled' && Array.isArray(pe.value) ? pe.value : []
  painel.value = pa.status === 'fulfilled' && Array.isArray(pa.value?.atrasos) ? pa.value : null
  carregando.value = false
})
</script>

<template>
  <section>
    <div class="cabecalho-pagina">
      <div>
        <h1>{{ saudacao }}, {{ primeiroNome }}</h1>
        <p class="suave">{{ dataExtenso }} · {{ carregando ? 'Carregando seu dia...' : resumo }}</p>
      </div>
      <router-link v-if="eu?.mestre" to="/sistema" class="botao-secundario como-botao">Configurar o sistema</router-link>
    </div>

    <div v-if="ehSocia" class="alternar visao-inicio" role="group" aria-label="De quem são as tarefas">
      <button type="button" :class="{ ativo: visao === 'minhas' }" :aria-pressed="visao === 'minhas'" @click="trocarVisao('minhas')">Minhas</button>
      <button type="button" :class="{ ativo: visao === 'equipe' }" :aria-pressed="visao === 'equipe'" @click="trocarVisao('equipe')">Equipe</button>
    </div>

    <div class="painel-tarefas">
      <section class="atrasadas" aria-label="Tarefas atrasadas">
        <router-link to="/agenda" class="atrasadas-topo">
          <span>Tarefas atrasadas</span>
          <b class="atrasadas-numero">{{ vencidos.length }}</b>
        </router-link>
        <p v-if="!carregando && atrasadas.length === 0" class="atrasadas-vazio">Nenhuma tarefa atrasada.</p>
        <ul v-else class="atrasadas-lista">
          <li v-for="i in atrasadas" :key="i.id">
            <button type="button" class="atrasada" @click="abrirTarefa(i.id)">
              <small>{{ ROTULO_TIPO[i.tipo] }}</small>
              <b class="caixa-alta">{{ i.providencia || i.descricao || ROTULO_TIPO[i.tipo] }}</b>
              <span>📅 {{ -diasEntre(hoje, i.data) }} {{ -diasEntre(hoje, i.data) === 1 ? 'dia atrasada' : 'dias atrasada' }}</span>
              <span>👤 {{ iniciais(nome(i.responsavelId)) }} · {{ nome(i.responsavelId) }}</span>
            </button>
          </li>
        </ul>
      </section>
      <div class="vencimentos" aria-label="Vencimentos">
        <router-link v-for="f in faixas" :key="f.chave" to="/agenda" class="vencimento" :class="'venc-' + f.chave">
          <span class="vencimento-rotulo">{{ f.rotulo }}</span>
          <span class="vencimento-numero">{{ f.total }}</span>
        </router-link>
      </div>
    </div>

    <div class="grade-resumo">
      <router-link to="/conferencia" class="indicador">
        <span class="indicador-numero">{{ pendentes.length }}</span>
        <span class="indicador-rotulo">Para conferir</span>
      </router-link>
      <router-link v-if="painel" to="/publicacoes" class="indicador" :class="{ 'alerta-medio': painel.aClassificar > 0 }">
        <span class="indicador-numero">{{ painel.aClassificar }}</span>
        <span class="indicador-rotulo">Publicações a classificar</span>
      </router-link>
    </div>

    <div class="duas-colunas">
      <div>
        <h2>Precisa de atenção agora</h2>
        <p v-if="!carregando && foco.length === 0" class="vazio">Nenhum atraso, urgência ou vencimento para hoje.</p>
        <CartaoAgenda v-for="i in foco" :key="i.id" :item="i" />
      </div>

      <aside class="painel">
        <h2>Próximos compromissos</h2>
        <p v-if="!carregando && compromissos.length === 0" class="suave">Sem audiências ou atendimentos nos próximos 14 dias.</p>
        <ul class="lista-simples">
          <li v-for="c in compromissos" :key="c.id">
            <b>{{ formatarData(c.data) }}<span v-if="c.hora" class="hora">{{ c.hora.substring(0, 5) }}</span></b>
            · {{ c.tipo === 'AUD' ? 'Audiência' : 'Atendimento' }}
            <span class="suave"> — {{ c.descricao || 'sem descrição' }}</span>
          </li>
        </ul>
        <p><router-link to="/agenda">Ver agenda completa</router-link></p>
      </aside>
    </div>
  </section>
</template>

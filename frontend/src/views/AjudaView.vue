<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import BolinhaTipo from '../components/BolinhaTipo.vue'
import { useSessao } from '../composables/useSessao'
import { useTour } from '../composables/useTour'
import { semAcento } from '../operador/comandos'
import { verbetesPara } from '../operador/conhecimento'
import { itensPara } from '../router/navegacao'

const { eu } = useSessao()
const roteador = useRouter()
const tour = useTour()
const busca = ref('')

const SIGLAS = [
  { sigla: 'CTR', nome: 'Controladoria' },
  { sigla: 'INI', nome: 'Petição inicial' },
  { sigla: 'CON', nome: 'Contestação' },
  { sigla: 'MAN', nome: 'Manifestação' },
  { sigla: 'AUD', nome: 'Audiência' },
  { sigla: 'REC', nome: 'Recurso' },
  { sigla: 'ATD', nome: 'Atendimento' },
] as const

const CORES = [
  { classe: 'cor-vermelho', nome: 'Vermelho', sentido: 'Vencido (até 30 dias)' },
  { classe: 'cor-amarelo', nome: 'Amarelo', sentido: 'Vence hoje' },
  { classe: 'cor-verde', nome: 'Verde', sentido: 'Vence amanhã' },
]

const PRIMEIROS_PASSOS: Record<string, string[]> = {
  SOCIA: ['Abra o Painel e veja a carga de trabalho e os atrasos.', 'Classifique a fila de Publicações.', 'Confira os prazos lançados por outras pessoas em Conferência.', 'Acompanhe o financeiro e os honorários.'],
  ADVOGADO: ['Veja seu dia em Início e Agenda.', 'Lance seus prazos em Prazos.', 'Confira o que outros lançaram em Conferência (se for supervisor).', 'Use Atendimento para propostas.'],
  ASSISTENTE: ['Veja a agenda do dia em Início.', 'Mantenha clientes e processos atualizados.', 'Use o assistente (Ctrl+K) para dúvidas.'],
  ESTAGIARIO: ['Veja o que foi distribuído a você em Início e Agenda.', 'Finalize tarefas: seu supervisor confere antes das sócias.', 'Tire dúvidas com o assistente (Ctrl+K).'],
}

const passosIniciais = computed(() => PRIMEIROS_PASSOS[eu.value?.perfil ?? ''] ?? PRIMEIROS_PASSOS.ASSISTENTE!)
const guias = computed(() => {
  const todos = eu.value ? verbetesPara(eu.value) : []
  const palavras = semAcento(busca.value).split(/\s+/).filter(Boolean)
  if (palavras.length === 0) return todos
  return todos.filter((v) => {
    const texto = semAcento([v.titulo, v.resposta, ...v.gatilhos, ...(v.passos ?? [])].join(' '))
    return palavras.every((p) => texto.includes(p))
  })
})
const telas = computed(() => (eu.value ? itensPara(eu.value.perfil, eu.value.mestre === true) : []))

function disponivel(comando: string) {
  return comando === 'tour' || telas.value.some((t) => 'ir:' + t.rota === comando)
}
function fazerTour() {
  if (eu.value) tour.iniciar(eu.value)
}
function abrir(comando: string) {
  if (comando.startsWith('ir:')) roteador.push(comando.slice(3))
  else if (comando === 'tour') fazerTour()
}
</script>

<template>
  <section class="ajuda">
    <h1>Ajuda e tour</h1>
    <p class="suave">Tudo para aprender a usar o sistema. Dúvidas a qualquer hora: tecle <kbd>Ctrl</kbd>+<kbd>K</kbd> e pergunte ao assistente ✦.</p>

    <div class="cartao">
      <h2>Tour guiado</h2>
      <p>Um passeio rápido pelas telas principais, adaptado ao seu perfil. Leva cerca de 2 minutos.</p>
      <button type="button" class="botao-primario" @click="fazerTour">Fazer o tour</button>
    </div>

    <div class="cartao">
      <h2>Seus primeiros passos</h2>
      <ol>
        <li v-for="p in passosIniciais" :key="p">{{ p }}</li>
      </ol>
    </div>

    <div class="cartao">
      <h2>Cores e siglas</h2>
      <ul class="legenda">
        <li v-for="c in CORES" :key="c.nome"><span class="amostra" :class="c.classe" aria-hidden="true" /> <b>{{ c.nome }}</b>: {{ c.sentido }}</li>
      </ul>
      <ul class="legenda">
        <li v-for="s in SIGLAS" :key="s.sigla"><BolinhaTipo :tipo="s.sigla" />: {{ s.nome }}</li>
      </ul>
    </div>

    <div class="cartao">
      <h2>Guias por tarefa</h2>
      <label class="rotulo" for="busca-ajuda">Buscar nos guias</label>
      <input id="busca-ajuda" v-model="busca" type="search" placeholder="prazo, publicação, honorários…" autocomplete="off" />
      <p v-if="guias.length === 0" class="suave" role="status">Nenhum guia com essas palavras. Pergunte ao assistente (Ctrl+K).</p>
      <details v-for="v in guias" :key="v.id" class="guia">
        <summary>{{ v.titulo }}</summary>
        <p>{{ v.resposta }}</p>
        <ol v-if="v.passos"><li v-for="p in v.passos" :key="p">{{ p }}</li></ol>
        <button v-if="v.comando && disponivel(v.comando)" type="button" class="botao-secundario" @click="abrir(v.comando)">Abrir</button>
      </details>
    </div>

    <div class="cartao">
      <h2>Telas que você pode usar</h2>
      <ul class="telas">
        <li v-for="t in telas" :key="t.rota"><router-link :to="t.rota">{{ t.rotulo }}</router-link> <span class="suave">· {{ t.grupo }}</span></li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.ajuda { display: grid; gap: 1rem; max-width: 52rem; }
.cartao { background: var(--cor-superficie, #fffdf9); border: 1px solid var(--cor-borda, #ddd3c3); border-radius: 12px; padding: 1rem 1.25rem; }
.cartao h2 { margin-top: 0; }
.legenda { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; margin: 0.4rem 0; }
.amostra { display: inline-block; width: 0.8rem; height: 0.8rem; border-radius: 50%; vertical-align: middle; }
.cor-vermelho { background: #c0392b; }
.cor-amarelo { background: #e0a800; }
.cor-verde { background: #2e8b57; }
.guia { border-top: 1px solid var(--cor-borda, #ddd3c3); padding: 0.5rem 0; }
.guia summary { cursor: pointer; font-weight: 600; }
.telas { columns: 2 14rem; list-style: none; padding: 0; }
kbd { border: 1px solid var(--cor-borda, #ddd3c3); border-radius: 4px; padding: 0 0.3rem; font-size: 0.85em; }
</style>

<script setup lang="ts">
import { az, azRotulos } from '../utils/ordenacao'
import { computed, onMounted, ref } from 'vue'
import { listarProcessos, type Processo } from '../api/cadastros'
import {
  buscarPublicacao,
  cadastrarProcessoDePublicacao,
  descartarPublicacao,
  listarPublicacoes,
  ROTULO_ESTADO,
  ROTULO_FONTE,
  vincularProcesso,
  type EstadoPublicacao,
  type MetadadosPublicacao,
  type Publicacao,
} from '../api/publicacoes'
import Feedback from '../components/Feedback.vue'
import SeletorOrdem from '../components/SeletorOrdem.vue'
import { useOrdenacao } from '../composables/useOrdenacao'
import ClassificarPublicacaoModal from '../components/ClassificarPublicacaoModal.vue'
import Modal from '../components/Modal.vue'
import FormMotivo from '../components/FormMotivo.vue'
import { useFeedback } from '../composables/useFeedback'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { formatarData } from '../utils/datas'

const { temPerfil } = useSessao()
const { carregar: carregarUsuarios, nome } = useUsuarios()
const { erro, aviso, executar } = useFeedback()

const publicacoes = ref<Publicacao[]>([])
const ordem = useOrdenacao<Publicacao>('publicacoes', [
  { chave: 'recentes', rotulo: 'Data da publicação', valor: (p) => -Date.parse(p.dataPublicacao) },
  { chave: 'processo', rotulo: 'Número do processo', valor: (p) => p.numeroProcesso },
  { chave: 'tribunal', rotulo: 'Tribunal', valor: (p) => p.tribunal },
  { chave: 'situacao', rotulo: 'Situação', valor: (p) => ROTULO_ESTADO[p.estado] },
  { chave: 'titular', rotulo: 'Em nome de', valor: (p) => nome(p.titularId) },
], [
  { chave: 'tribunal', rotulo: 'Tribunal', valor: (p) => p.tribunal },
  { chave: 'situacao', rotulo: 'Situação', valor: (p) => ROTULO_ESTADO[p.estado] },
  { chave: 'titular', rotulo: 'Em nome de', valor: (p) => nome(p.titularId) },
])
const gruposLista = computed(() => ordem.grupos(publicacoes.value))

const processos = ref<Processo[]>([])
const carregando = ref(true)
const estado = ref<EstadoPublicacao | ''>('')
const classificando = ref<number | null>(null)
const descartando = ref<number | null>(null)
const vinculando = ref<number | null>(null)
const processoEscolhido = ref<number | ''>('')
const conteudos = ref<Record<number, string>>({})
const cadastrando = ref<number | null>(null)
const metaCadastro = ref<MetadadosPublicacao | null>(null)
const clienteEscolhido = ref('')

const ehSocia = computed(() => temPerfil('SOCIA'))

async function recarregar() {
  await executar(async () => {
    publicacoes.value = await listarPublicacoes(estado.value || undefined)
  }, '', true)
  carregando.value = false
}

const clientePorProcesso = computed(() => new Map(processos.value.map((x) => [x.id, x.clienteNome])))
const clientePorNumero = computed(() => new Map(processos.value.map((x) => [x.numero, x.clienteNome])))

/** Cliente da publicacao: pelo processo vinculado ou, se ainda nao vinculada, pelo numero CNJ cadastrado. */
function clienteDe(p: Publicacao): string {
  const nomeCliente = (p.processoId != null ? clientePorProcesso.value.get(p.processoId) : undefined) ?? clientePorNumero.value.get(p.numeroProcesso)
  return nomeCliente ?? 'Cliente não identificado'
}

async function carregarProcessos() {
  if (processos.value.length === 0) {
    await executar(async () => {
      processos.value = (await listarProcessos()).filter((p) => p.ativo)
    }, '', true)
  }
}

function abrirClassificar(p: Publicacao) {
  classificando.value = classificando.value === p.id ? null : p.id
}

async function aoClassificar(mensagem: string) {
  classificando.value = null
  aviso.value = mensagem
  await recarregar()
}

async function descartar(p: Publicacao, motivo: string) {
  if (await executar(() => descartarPublicacao(p.id, motivo), 'Publicação descartada com registro.')) {
    descartando.value = null
    await recarregar()
  }
}

async function abrirCadastro(p: Publicacao) {
  if (cadastrando.value === p.id) {
    cadastrando.value = null
    return
  }
  await executar(async () => {
    const completa = await buscarPublicacao(p.id)
    metaCadastro.value = completa.metadados
    clienteEscolhido.value = completa.metadados?.partes[0]?.nome ?? ''
    cadastrando.value = p.id
  }, '', true)
}

async function cadastrarAuto(p: Publicacao) {
  const nomeCliente = clienteEscolhido.value.trim()
  if (await executar(() => cadastrarProcessoDePublicacao(p.id, { clienteId: null, nomeCliente }), 'Processo e cliente cadastrados a partir da publicação.')) {
    cadastrando.value = null
    await recarregar()
  }
}

async function abrirVinculo(p: Publicacao) {
  await carregarProcessos()
  processoEscolhido.value = ''
  vinculando.value = vinculando.value === p.id ? null : p.id
}

async function vincular(p: Publicacao) {
  if (await executar(() => vincularProcesso(p.id, processoEscolhido.value as number), 'Processo vinculado.')) {
    vinculando.value = null
    await recarregar()
  }
}

async function verConteudo(p: Publicacao) {
  if (conteudos.value[p.id] !== undefined) {
    const { [p.id]: _, ...resto } = conteudos.value
    conteudos.value = resto
    return
  }
  await executar(async () => {
    const completa = await buscarPublicacao(p.id)
    conteudos.value = { ...conteudos.value, [p.id]: completa.conteudo ?? '(sem conteúdo)' }
  }, '', true)
}

onMounted(async () => {
  await carregarUsuarios()
  await recarregar()
  await carregarProcessos()
})
</script>

<template>
  <section>
    <h1>Publicações</h1>
    <p class="suave">
      A fila "A classificar" é tratada pelas sócias. Itens ignorados por filtro ficam no registro da captura, nunca
      somem.
    </p>
    <div class="barra-ferramentas">
      <label>
        Estado
        <select v-model="estado" @change="recarregar">
          <option value="">Todos</option>
          <option v-for="[v, r] in azRotulos(ROTULO_ESTADO)" :key="v" :value="v">{{ r }}</option>
        </select>
      </label>
    </div>

    <Feedback :erro="erro" :aviso="aviso" />
    <SeletorOrdem :ordem="ordem" :total="publicacoes.length" />
    <p v-if="carregando">Carregando...</p>
    <p v-else-if="publicacoes.length === 0" class="suave">Nenhuma publicação.</p>

    <template v-for="g in gruposLista" :key="g.titulo">
      <h2 v-if="g.titulo" class="grupo-titulo">{{ g.titulo }} <span class="suave">({{ g.itens.length }})</span></h2>
      <article v-for="p in g.itens" :key="p.id"  class="cartao" :class="{ destaque: p.estado === 'A_CLASSIFICAR' }">
      <header class="cartao-topo">
        <b>{{ p.numeroFormatado || p.numeroProcesso }}</b>
        <span class="selo selo-cliente">{{ clienteDe(p) }}</span>
        <span v-for="f in p.fontes" :key="f" class="selo">{{ ROTULO_FONTE[f] }}</span>
        <span class="cartao-quando">{{ formatarData(p.dataPublicacao) }}</span>
      </header>
      <p class="suave">
        {{ p.tribunal }} · em nome de {{ nome(p.titularId) }} · {{ ROTULO_ESTADO[p.estado] }}
      </p>
      <p v-if="p.somenteEmUmaFonte" class="alerta"><span aria-hidden="true">⚠</span> Apareceu em uma única fonte</p>
      <p v-if="p.sugerirCadastro" class="alerta">Processo ainda não cadastrado: sugerido cadastrar.</p>
      <p v-else-if="p.processoId" class="suave">Vinculada ao processo #{{ p.processoId }}</p>
      <p v-if="p.motivoDescarte" class="suave">Motivo do descarte: {{ p.motivoDescarte }}</p>
      <p v-if="p.agendamentoId" class="suave">Gerou o prazo #{{ p.agendamentoId }} (veja em Prazos).</p>
      <p class="texto-livre">{{ p.resumo }}</p>
      <pre v-if="conteudos[p.id] !== undefined" class="conteudo-bruto">{{ conteudos[p.id] }}</pre>

      <div class="cartao-acoes">
        <button type="button" class="botao-secundario" :aria-expanded="conteudos[p.id] !== undefined" @click="verConteudo(p)">
          {{ conteudos[p.id] !== undefined ? 'Ocultar texto' : 'Ver texto completo' }}
        </button>
        <template v-if="ehSocia && p.estado === 'A_CLASSIFICAR'">
          <button v-if="p.sugerirCadastro" type="button" class="botao-secundario" @click="abrirCadastro(p)">Cadastrar processo automaticamente</button>
          <button type="button" class="botao-primario" @click="abrirClassificar(p)">Classificar</button>
          <button type="button" class="botao-secundario" @click="descartando = descartando === p.id ? null : p.id">Descartar</button>
        </template>
        <button
          v-if="p.estado !== 'DESCARTADA_COM_REGISTRO' && !p.processoId"
          type="button"
          class="botao-secundario"
          @click="abrirVinculo(p)"
        >
          Vincular processo
        </button>
      </div>

      <FormMotivo
        v-if="descartando === p.id"
        rotulo="Motivo do descarte"
        botao="Descartar"
        @enviar="(m) => descartar(p, m)"
        @cancelar="descartando = null"
      />

      <form v-if="vinculando === p.id" class="grupo-botoes" @submit.prevent="vincular(p)">
        <label>
          Processo
          <select v-model="processoEscolhido" required>
            <option value="">Selecione</option>
            <option v-for="x in az(processos, (x) => x.clienteNome + ' ' + x.numeroFormatado)" :key="x.id" :value="x.id">{{ x.numeroFormatado }} · {{ x.clienteNome }}</option>
          </select>
        </label>
        <button type="submit" class="botao-secundario">Vincular</button>
      </form>

      <Modal :aberto="cadastrando === p.id" titulo="Cadastrar processo e cliente" form-id="f-cadastrarAutop" salvar-rotulo="Cadastrar" :erro="erro" @fechar="cadastrando = null">
        <form id="f-cadastrarAutop" class="formulario" @submit.prevent="cadastrarAuto(p)">
          <p class="suave largo">
            Dados lidos da publicação:
            <template v-if="metaCadastro">
              {{ [metaCadastro.classe, metaCadastro.orgao, metaCadastro.tipoComunicacao].filter(Boolean).join(' · ') || 'sem classe/órgão' }}
              <a v-if="metaCadastro.link" :href="metaCadastro.link" target="_blank" rel="noopener noreferrer">abrir no tribunal</a>
            </template>
            <template v-else>a fonte não informou classe, órgão nem partes: digite o cliente.</template>
          </p>
          <label>
            Quem é o cliente?
            <input v-model="clienteEscolhido" list="partes-publicacao" required maxlength="200" />
            <datalist id="partes-publicacao">
              <option v-for="pt in metaCadastro?.partes ?? []" :key="pt.nome" :value="pt.nome">{{ pt.polo ?? '' }}</option>
            </datalist>
          </label>
          <p class="suave largo">As demais partes entram como parte contrária. Se já existir cliente com este nome, ele é reaproveitado.</p>
        </form>
      </Modal>

      <ClassificarPublicacaoModal :publicacao="p" :aberto="classificando === p.id" @fechar="classificando = null" @classificada="aoClassificar" />
      </article>
    </template>
  </section>
</template>

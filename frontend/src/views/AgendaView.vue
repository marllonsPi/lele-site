<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  anotarNoProcesso,
  carregarLinhaDoTempo,
  concluirProcesso,
  definirProvidencia,
  etiquetarAgendamento,
  finalizar,
  marcarClienteAtualizado,
  reabrirProcesso,
  reagendar,
  ROTULO_MODALIDADE,
  ROTULO_STATUS,
  ROTULO_TIPO,
  type ItemAgenda,
  type LinhaDoTempoApi,
} from '../api/agenda'
import { ApiError } from '../api/http'
import AgendamentoDetalhe from '../components/AgendamentoDetalhe.vue'
import BolinhaTipo from '../components/BolinhaTipo.vue'
import FormMotivo from '../components/FormMotivo.vue'
import LinhaDoTempo from '../components/LinhaDoTempo.vue'
import QuadroSugestao from '../components/QuadroSugestao.vue'
import SeletorEtiquetas from '../components/SeletorEtiquetas.vue'
import TarefasPainel from '../components/TarefasPainel.vue'
import { etiquetarProcesso } from '../api/etiquetas'
import { useEtiquetas } from '../composables/useEtiquetas'
import { ROTULO_AREA } from '../api/cadastros'
import { useAgendaLateral } from '../composables/useAgendaLateral'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { iniciais, movimentacaoPendente, montarMarcos, rotuloRelativo } from '../utils/agendaLinha'
import { formatarData, formatarHora, hojeIso } from '../utils/datas'

/** Detalhe de um item da agenda (aberto pela barra lateral): tudo sobre o processo, anotacoes e linha do tempo. */
const rota = useRoute()
const roteador = useRouter()
const { eu, temPerfil } = useSessao()
const { carregar: carregarUsuarios, nome } = useUsuarios()
const { itens, processos, processoPorId, publicacoes, versao, carregar, mudou, abrirAgendar } = useAgendaLateral()
const { carregar: carregarEtiquetas } = useEtiquetas()

const hoje = hojeIso()
const id = computed(() => (rota.params.id ? Number(rota.params.id) : null))
const linha = ref<LinhaDoTempoApi | null>(null)
const carregando = ref(false)
const erro = ref('')
const aviso = ref('')
const finalizando = ref(false)
const enviosConclusao = ref(new Set<number>())
const enviandoConclusao = computed(() => id.value != null && enviosConclusao.value.has(id.value))
const providencia = ref('')
const salvandoProvidencia = ref(false)
const reagendando = ref(false)
const novaData = ref('')
const novaHora = ref('10:00')
const motivoReag = ref('')
const nota = ref('')
const salvandoNota = ref(false)

const selecionado = computed<ItemAgenda | null>(
  () => linha.value?.itens.find((i) => i.id === id.value) ?? itens.value.find((i) => i.id === id.value) ?? null,
)
const processoSel = computed(() => (selecionado.value?.processoId != null ? processoPorId.value.get(selecionado.value.processoId) : undefined))
const marcos = computed(() =>
  linha.value
    ? montarMarcos(
        linha.value.itens,
        publicacoes.value.filter((p) => p.processoId != null && p.processoId === linha.value!.processoId),
        linha.value.eventos,
        hoje,
      )
    : [],
)
const classeDoProcesso = computed(() => {
  const p = processoSel.value
  return [p?.classe, p?.area ? (ROTULO_AREA as Record<string, string>)[p.area] ?? p.area : ''].filter(Boolean).join(' · ')
})
watch(
  () => selecionado.value?.providencia ?? '',
  (v) => {
    providencia.value = v
  },
  { immediate: true },
)
const concluido = computed(() => !!processoSel.value?.concluidoEm)
const podeConcluir = computed(
  () => !!processoSel.value && (temPerfil('SOCIA') || (temPerfil('ADVOGADO') && processoSel.value.advogadoId === eu.value?.id)),
)
const podeAtualizarCliente = computed(() => !temPerfil('ESTAGIARIO'))
/** Data da movimentacao ainda nao comunicada ao cliente (publicacao mais nova que o ultimo "cliente atualizado"). */
const movimentacao = computed(() =>
  processoSel.value && !concluido.value
    ? movimentacaoPendente(publicacoes.value, processoSel.value.id, processoSel.value.clienteAtualizadoEm)
    : null,
)
const podeHonorarios = computed(
  () => temPerfil('SOCIA') || (temPerfil('ADVOGADO') && eu.value?.id === selecionado.value?.responsavelId),
)
const podeReagendar = computed(() => !temPerfil('ESTAGIARIO') && (selecionado.value?.status === 'PENDENTE' || selecionado.value?.status === 'DEVOLVIDO' || selecionado.value?.status === 'AGUARDANDO_CONFERENCIA_PRAZO'))
const podeFinalizar = computed(() => selecionado.value?.status === 'PENDENTE' || selecionado.value?.status === 'DEVOLVIDO')

function mensagem(e: unknown): string {
  return e instanceof ApiError && e.detalhe ? e.detalhe : 'Não foi possível concluir a operação.'
}

function quando(i: ItemAgenda): string {
  return [formatarData(i.data), i.hora ? formatarHora(i.hora) : ''].filter(Boolean).join(' ')
}

async function recarregarLinha() {
  if (id.value == null) {
    return
  }
  try {
    linha.value = await carregarLinhaDoTempo(id.value)
  } catch (e) {
    linha.value = null
    erro.value = mensagem(e)
  }
}

async function abrir() {
  linha.value = null
  erro.value = ''
  aviso.value = ''
  finalizando.value = false
  reagendando.value = false
  nota.value = ''
  if (id.value == null) {
    return
  }
  carregando.value = true
  await recarregarLinha()
  carregando.value = false
}

async function concluir(resumo?: string) {
  const itemId = selecionado.value?.id
  if (itemId == null || !podeFinalizar.value || enviosConclusao.value.has(itemId)) {
    return
  }
  enviosConclusao.value.add(itemId)
  erro.value = ''
  aviso.value = ''
  try {
    const atualizado = await finalizar(itemId, resumo)
    itens.value = itens.value.filter((item) => item.id !== itemId)
    if (id.value === itemId) {
      if (linha.value) {
        linha.value = { ...linha.value, itens: linha.value.itens.map((item) => item.id === itemId ? atualizado : item) }
      }
      finalizando.value = false
      aviso.value = 'Item finalizado e enviado para conferência.'
    }
  } catch (e) {
    if (id.value === itemId) erro.value = mensagem(e)
  } finally {
    enviosConclusao.value.delete(itemId)
  }
}

function aoFinalizar(evento: Event) {
  if (evento.target instanceof HTMLInputElement) evento.target.checked = false
  if (enviandoConclusao.value) return
  if (selecionado.value?.tipo === 'ATD') {
    finalizando.value = !finalizando.value
  } else {
    void concluir()
  }
}

async function concluirDoProcesso() {
  const p = processoSel.value
  if (!p || !window.confirm(`Concluir o processo ${p.numeroFormatado}? Ele sai da agenda e passa a constar como concluído nos relatórios.`)) {
    return
  }
  erro.value = ''
  try {
    await concluirProcesso(p.id)
    aviso.value = 'Processo concluído: saiu da agenda e consta nos relatórios.'
    await carregar()
    mudou()
    await roteador.push({ name: 'agenda' })
  } catch (e) {
    erro.value = mensagem(e)
  }
}

async function reabrirDoProcesso() {
  const p = processoSel.value
  if (!p) {
    return
  }
  erro.value = ''
  try {
    await reabrirProcesso(p.id)
    aviso.value = 'Processo reaberto.'
    await carregar()
    mudou()
  } catch (e) {
    erro.value = mensagem(e)
  }
}

async function clienteAtualizado() {
  const p = processoSel.value
  if (!p) {
    return
  }
  erro.value = ''
  try {
    await marcarClienteAtualizado(p.id)
    aviso.value = 'Registrado: cliente atualizado.'
    await carregar()
    mudou()
  } catch (e) {
    erro.value = mensagem(e)
  }
}

const podeDefinirProvidencia = computed(
  () => !!selecionado.value && (temPerfil('SOCIA') || eu.value?.id === selecionado.value.responsavelId),
)

async function salvarProvidencia() {
  const i = selecionado.value
  if (!i) {
    return
  }
  erro.value = ''
  salvandoProvidencia.value = true
  try {
    await definirProvidencia(i.id, providencia.value)
    aviso.value = 'Providência registrada.'
    await carregar()
    await recarregarLinha()
    mudou()
  } catch (e) {
    erro.value = mensagem(e)
  } finally {
    salvandoProvidencia.value = false
  }
}

function alternarReagendamento() {
  reagendando.value = !reagendando.value
  const i = selecionado.value
  if (reagendando.value && i) {
    novaData.value = i.data
    novaHora.value = i.hora ? i.hora.substring(0, 5) : '10:00'
    motivoReag.value = ''
  }
}

async function confirmarReagendamento() {
  const i = selecionado.value
  if (!i) {
    return
  }
  erro.value = ''
  aviso.value = ''
  try {
    const r = await reagendar(i.id, { data: novaData.value, hora: i.hora ? novaHora.value : null, motivo: motivoReag.value.trim() })
    reagendando.value = false
    aviso.value = r.avisos.length
      ? 'Reagendado, mas há conflito de horário com outro compromisso.'
      : 'Reagendado. O motivo ficou registrado nas observações.'
    await carregar()
    await recarregarLinha()
    mudou()
  } catch (e) {
    erro.value = mensagem(e)
  }
}

async function registrarNota() {
  if (!selecionado.value || !nota.value.trim()) {
    return
  }
  erro.value = ''
  salvandoNota.value = true
  try {
    linha.value = await anotarNoProcesso(selecionado.value.id, nota.value.trim())
    nota.value = ''
  } catch (e) {
    erro.value = mensagem(e)
  } finally {
    salvandoNota.value = false
  }
}

/** Publicacao que originou a tarefa (classificada como este prazo ou audiencia). */
const publicacaoOrigem = computed(() => (selecionado.value ? publicacoes.value.find((p) => p.agendamentoId === selecionado.value!.id) ?? null : null))

function trocarItem(atualizado: ItemAgenda) {
  itens.value = itens.value.map((i) => (i.id === atualizado.id ? atualizado : i))
  if (linha.value) {
    linha.value = { ...linha.value, itens: linha.value.itens.map((i) => (i.id === atualizado.id ? atualizado : i)) }
  }
}

async function salvarEtiquetasTarefa(ids: number[]) {
  const i = selecionado.value
  if (!i) return
  try {
    trocarItem(await etiquetarAgendamento(i.id, ids))
    aviso.value = 'Etiquetas da tarefa salvas.'
  } catch (e) {
    throw new Error(mensagem(e))
  }
}

async function salvarEtiquetasProcesso(ids: number[]) {
  const p = processoSel.value
  if (!p) return
  try {
    const novo = await etiquetarProcesso(p.id, ids)
    processos.value = processos.value.map((x) => (x.id === p.id ? { ...x, ...novo } : x))
    aviso.value = 'Marcadores do processo salvos.'
  } catch (e) {
    throw new Error(mensagem(e))
  }
}

async function copiarId() {
  if (!selecionado.value) return
  try {
    await navigator.clipboard.writeText(String(selecionado.value.id))
    aviso.value = 'ID da tarefa copiado.'
  } catch {
    aviso.value = `ID da tarefa: ${selecionado.value.id}`
  }
}

function irPara(alvo: string) {
  document.getElementById(alvo)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

watch(id, abrir)
watch(versao, () => {
  if (id.value != null) {
    void recarregarLinha()
  }
})
onMounted(async () => {
  void carregarEtiquetas()
  await carregarUsuarios()
  await abrir()
})
</script>

<template>
  <section>
    <h1>{{ id == null ? 'Tarefas' : 'Tarefa' }}</h1>
    <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
    <p v-if="aviso" class="ok" role="status">{{ aviso }}</p>

    <TarefasPainel v-if="id == null" />

    <p v-else-if="carregando" class="suave">Carregando...</p>
    <p v-else-if="!selecionado" class="suave">
      Item não encontrado ou fora da sua visão.
      <button type="button" class="botao-secundario" @click="roteador.push({ name: 'agenda' })">Voltar</button>
    </p>

    <div v-else class="agenda-detalhe ficha-tarefa">
      <div class="ficha-barra">
        <button type="button" class="link-acao" @click="roteador.push({ name: 'agenda' })">« Voltar às tarefas</button>
        <span class="ficha-id">
          ID da tarefa <b>{{ selecionado.id }}</b>
          <button type="button" class="botao-icone" title="Copiar o ID" aria-label="Copiar o ID da tarefa" @click="copiarId">⧉</button>
        </span>
      </div>

      <div class="ficha-colunas">
        <div class="ficha-principal">
          <section class="ficha" aria-label="Agendamento">
            <header class="cartao-topo">
              <BolinhaTipo :tipo="selecionado.tipo" />
              <h2 class="ficha-titulo">{{ ROTULO_TIPO[selecionado.tipo] }}</h2>
              <span v-if="selecionado.urgente" class="urgente"><span aria-hidden="true">⚠</span> URGENTE</span>
              <span class="cartao-quando">{{ rotuloRelativo(selecionado.data, hoje) }}</span>
            </header>
            <p class="ficha-subtitulo">
              <span>{{ selecionado.providencia || selecionado.descricao || ROTULO_TIPO[selecionado.tipo] }}</span>
              <span v-if="selecionado.prazoFatal" class="fatal" title="Prazo fatal">⏰ {{ formatarData(selecionado.prazoFatal) }}</span>
            </p>
            <p class="ficha-situacao">
              <span>📅 {{ quando(selecionado) }}</span>
              <span class="selo" :class="'situacao-' + selecionado.status">{{ ROTULO_STATUS[selecionado.status] }}</span>
            </p>
            <SeletorEtiquetas :ids="selecionado.etiquetaIds" :pode-editar="podeDefinirProvidencia" :salvar="salvarEtiquetasTarefa" />
            <p v-if="selecionado.descricao && selecionado.providencia" class="texto-livre">{{ selecionado.descricao }}</p>
            <dl class="dados-processo">
              <div><dt>Cliente</dt><dd>{{ processoSel?.clienteNome ?? '—' }}</dd></div>
              <div><dt>Classe</dt><dd>{{ classeDoProcesso || '—' }}</dd></div>
              <template v-if="selecionado.prazoFatal">
                <div><dt>Prazo fatal</dt><dd>{{ formatarData(selecionado.prazoFatal) }}</dd></div>
                <div><dt>Prazo do escritório</dt><dd>{{ formatarData(selecionado.prazoInterno) }}</dd></div>
              </template>
              <template v-else>
                <div><dt>Data e hora</dt><dd>{{ quando(selecionado) }}</dd></div>
                <div v-if="selecionado.modalidade"><dt>Modalidade</dt><dd>{{ ROTULO_MODALIDADE[selecionado.modalidade] }}<template v-if="selecionado.localOuLink"> · {{ selecionado.localOuLink }}</template></dd></div>
              </template>
              <div><dt>Agendamento</dt><dd>{{ selecionado.tipo }}</dd></div>
              <div><dt>Situação</dt><dd>{{ ROTULO_STATUS[selecionado.status] }}</dd></div>
              <div><dt>Responsável</dt><dd :title="nome(selecionado.responsavelId)">{{ iniciais(nome(selecionado.responsavelId)) }} · {{ nome(selecionado.responsavelId) }}</dd></div>
            </dl>
            <div class="providencia">
              <label v-if="podeDefinirProvidencia">
                Providência: o que deve ser feito
                <textarea v-model="providencia" rows="3" maxlength="2000" placeholder="Quem vai resolver descreve aqui o que precisa ser feito."></textarea>
              </label>
              <p v-else><b>Providência:</b> {{ selecionado.providencia || 'ainda não definida pelo responsável.' }}</p>
              <button v-if="podeDefinirProvidencia" type="button" class="botao-secundario" :disabled="salvandoProvidencia || providencia.trim() === (selecionado.providencia ?? '')" @click="salvarProvidencia">
                Salvar providência
              </button>
            </div>
            <p v-if="selecionado.alertaAudiencia" class="alerta"><span aria-hidden="true">🔔</span> Audiência em até 10 dias</p>
            <div class="ficha-rodape">
              <label v-if="podeFinalizar" class="marcar">
                <input type="checkbox" :disabled="enviandoConclusao" @change="aoFinalizar" /> Concluído
              </label>
              <label v-if="podeReagendar" class="marcar">
                <input type="checkbox" :checked="reagendando" @change="alternarReagendamento" /> Reagendamento
              </label>
              <button v-if="selecionado.processoId" type="button" class="botao-secundario" @click="abrirAgendar(selecionado.processoId)">
                Agendar neste processo
              </button>
            </div>
            <form v-if="reagendando" class="linha-form reagendar" @submit.prevent="confirmarReagendamento">
              <label>
                {{ selecionado.hora ? 'Novo dia' : 'Nova data de trabalho (até ' + formatarData(selecionado.prazoFatal) + ')' }}
                <input v-model="novaData" type="date" required :max="selecionado.prazoFatal ?? undefined" />
              </label>
              <label v-if="selecionado.hora">Nova hora <input v-model="novaHora" type="time" required /></label>
              <label>Motivo <input v-model="motivoReag" maxlength="500" required /></label>
              <button type="submit" class="botao-primario">Reagendar</button>
            </form>
            <FormMotivo
              v-if="finalizando"
              rotulo="Resumo do atendimento"
              botao="Concluir atendimento"
              :obrigatorio="false"
              :ocupado="enviandoConclusao"
              @enviar="(t) => concluir(t)"
              @cancelar="finalizando = false"
            />
          </section>

          <section v-if="processoSel" aria-label="Dados do processo">
            <h3>Informações gerais <span v-if="concluido" class="selo">Concluído em {{ formatarData(processoSel.concluidoEm) }}</span></h3>
            <dl class="dados-processo">
              <div><dt>Número</dt><dd>{{ processoSel.numeroFormatado }}</dd></div>
              <div><dt>Cliente</dt><dd>{{ processoSel.clienteNome }}</dd></div>
              <div><dt>Tribunal</dt><dd>{{ processoSel.tribunal }}</dd></div>
              <div v-if="processoSel.varaComarca"><dt>Vara / comarca</dt><dd>{{ processoSel.varaComarca }}</dd></div>
              <div v-if="processoSel.classe"><dt>Classe</dt><dd>{{ processoSel.classe }}</dd></div>
              <div v-if="processoSel.situacao"><dt>Situação</dt><dd>{{ processoSel.situacao }}</dd></div>
              <div><dt>Advogado titular</dt><dd>{{ nome(processoSel.advogadoId) }}</dd></div>
            </dl>
            <div class="etiquetas-processo">
              <span class="suave">Marcadores do processo:</span>
              <SeletorEtiquetas :ids="processoSel.etiquetaIds" :pode-editar="temPerfil('SOCIA')" :salvar="salvarEtiquetasProcesso" />
            </div>
            <p v-if="processoSel.partes?.length" class="suave">
              Partes: {{ processoSel.partes.map((p) => p.nome + ' (' + p.papel.toLowerCase() + ')').join(' · ') }}
            </p>
            <div class="cartao-acoes">
              <button v-if="!concluido && podeConcluir" type="button" class="botao-secundario" @click="concluirDoProcesso">Concluir processo</button>
              <button v-if="concluido && temPerfil('SOCIA')" type="button" class="botao-secundario" @click="reabrirDoProcesso">Reabrir processo</button>
              <button v-if="processoSel.clienteAtualizadoEm && !movimentacao" type="button" class="botao-secundario" @click="clienteAtualizado">
                Cliente atualizado em {{ formatarData(processoSel.clienteAtualizadoEm) }} · registrar de novo
              </button>
            </div>
          </section>

          <section v-if="publicacaoOrigem" aria-label="Publicação de origem">
            <h3>Publicação</h3>
            <dl class="dados-processo dados-publicacao">
              <div><dt>Disponibilização</dt><dd>{{ formatarData(publicacaoOrigem.dataPublicacao) }}</dd></div>
              <div><dt>Vara / órgão</dt><dd>{{ publicacaoOrigem.metadados?.orgao || '—' }}</dd></div>
              <div><dt>Tribunal</dt><dd>{{ publicacaoOrigem.tribunal || '—' }}</dd></div>
              <div v-if="publicacaoOrigem.metadados?.tipoComunicacao"><dt>Comunicação</dt><dd>{{ publicacaoOrigem.metadados.tipoComunicacao }}</dd></div>
            </dl>
            <p class="texto-livre suave">{{ publicacaoOrigem.resumo || 'Não há texto de publicação.' }}</p>
          </section>

          <section id="historico" aria-label="Linha do tempo">
            <h3>Tramitação <span class="suave">(o que já foi feito e o que vem)</span></h3>
            <LinhaDoTempo :marcos="marcos" :hoje="hoje" :destaque="selecionado.id" />
          </section>

          <section v-if="selecionado.processoId" aria-label="Anotar no processo">
            <h3>O que já foi feito neste processo</h3>
            <p class="suave">Anote o andamento para que outro advogado se inteire quando entrar no caso. Fica no histórico, com autor e data, e não pode ser apagado.</p>
            <form class="linha-form form-nota" @submit.prevent="registrarNota">
              <label>
                Nova anotação
                <textarea v-model="nota" rows="3" maxlength="5000" required placeholder="Ex.: protocolada a réplica; aguardando decisão sobre a prova pericial."></textarea>
              </label>
              <button type="submit" class="botao-primario" :disabled="salvandoNota || !nota.trim()">Registrar anotação</button>
            </form>
          </section>
        </div>

        <aside class="ficha-lateral">
          <section aria-label="Prazos">
            <h3>Prazos</h3>
            <dl v-if="selecionado.prazoFatal" class="lista-prazos">
              <div v-if="selecionado.inicioPrazo"><dt>Início</dt><dd>{{ formatarData(selecionado.inicioPrazo) }}</dd></div>
              <div><dt>Prazo do escritório</dt><dd>{{ formatarData(selecionado.prazoInterno) }}</dd></div>
              <div class="fatal"><dt>Prazo fatal</dt><dd>{{ formatarData(selecionado.prazoFatal) }}</dd></div>
            </dl>
            <dl v-else class="lista-prazos">
              <div><dt>Data e hora</dt><dd>{{ quando(selecionado) }}</dd></div>
              <div v-if="selecionado.duracaoMin"><dt>Duração</dt><dd>{{ selecionado.duracaoMin }} min</dd></div>
            </dl>
          </section>

          <section v-if="movimentacao && podeAtualizarCliente" class="aviso-cliente" aria-label="Atualizar cliente">
            <p>
              <b>📣 Atualizar o cliente.</b> Houve movimentação em {{ formatarData(movimentacao) }} e o cliente ainda não foi avisado.
            </p>
            <div class="cartao-acoes">
              <router-link class="botao-secundario como-botao" to="/relatorios">Gerar relatório ao cliente</router-link>
              <button type="button" class="botao-primario" @click="clienteAtualizado">Marcar cliente atualizado</button>
            </div>
          </section>

          <section id="documentos" aria-label="Observações do agendamento">
            <AgendamentoDetalhe :id="selecionado.id" :key="selecionado.id" @mudou="mudou" />
            <QuadroSugestao v-if="selecionado.tipo === 'ATD' && podeHonorarios" :agendamento-id="selecionado.id" :pode-assinar="temPerfil('SOCIA')" />
          </section>
        </aside>
      </div>

      <nav class="ficha-acoes-fixas" aria-label="Atalhos da tarefa">
        <a href="#documentos" class="botao-secundario como-botao" @click.prevent="irPara('documentos')">📎 Documentos e observações</a>
        <a href="#historico" class="botao-secundario como-botao" @click.prevent="irPara('historico')">🕑 Histórico</a>
      </nav>
    </div>
  </section>
</template>

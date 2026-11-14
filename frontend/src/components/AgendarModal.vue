<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  carregarClientes,
  lancarPrazo,
  marcarCompromisso,
  ROTULO_MODALIDADE,
  ROTULO_TIPO,
  TIPOS_PRAZO,
  type AvisoConflito,
  type ClienteResumo,
  type Modalidade,
  type TipoAgendamento,
} from '../api/agenda'
import { ApiError } from '../api/http'
import Modal from './Modal.vue'
import { useAgendaLateral } from '../composables/useAgendaLateral'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { formatarData, hojeIso } from '../utils/datas'
import { az, azRotulos } from '../utils/ordenacao'

const { eu, temPerfil } = useSessao()
const { usuarios, carregar: carregarUsuarios } = useUsuarios()
const { modal, processos, aviso, carregar, mudou } = useAgendaLateral()

const TIPOS_AGENDAVEIS: TipoAgendamento[] = ['AUD', 'ATD', ...TIPOS_PRAZO]
const clientes = ref<ClienteResumo[]>([])
const erro = ref('')
const avisosConflito = ref<AvisoConflito[]>([])
const form = ref(formVazio(''))

function formVazio(processoId: number | '') {
  return {
    tipo: 'AUD' as TipoAgendamento,
    processoId: processoId as number | '',
    clienteId: '' as number | '',
    descricao: '',
    responsavelId: eu.value?.id ?? 0,
    urgente: false,
    data: hojeIso(1),
    hora: '10:00',
    duracaoMin: 60,
    modalidade: 'PRESENCIAL' as Modalidade,
    localOuLink: '',
    inicioPrazo: hojeIso(),
    prazoFatal: hojeIso(15),
  }
}

const ehPrazo = computed(() => TIPOS_PRAZO.includes(form.value.tipo))
const responsaveis = computed(() => usuarios.value.filter((u) => u.ativo))
const podeEscolherUsuario = computed(() => temPerfil('SOCIA'))

watch(
  () => modal.value.aberto,
  async (aberto) => {
    if (!aberto) {
      return
    }
    form.value = formVazio(modal.value.processoId)
    erro.value = ''
    try {
      await carregarUsuarios()
      if (clientes.value.length === 0) {
        clientes.value = await carregarClientes()
      }
    } catch (e) {
      erro.value = mensagem(e)
    }
  },
)

function mensagem(e: unknown): string {
  return e instanceof ApiError && e.detalhe ? e.detalhe : 'Não foi possível concluir a operação.'
}

async function marcar() {
  erro.value = ''
  aviso.value = ''
  avisosConflito.value = []
  const f = form.value
  try {
    if (ehPrazo.value) {
      const criado = await lancarPrazo({
        processoId: f.processoId as number,
        tipo: f.tipo,
        descricao: f.descricao,
        responsavelId: f.responsavelId,
        urgente: f.urgente,
        inicioPrazo: f.inicioPrazo,
        prazoFatal: f.prazoFatal,
      })
      aviso.value = `Prazo lançado: interno em ${formatarData(criado.prazoInterno)}. Aguarda conferência de outra pessoa.`
    } else {
      const r = await marcarCompromisso({
        tipo: f.tipo as 'AUD' | 'ATD',
        processoId: f.processoId === '' ? null : f.processoId,
        clienteId: f.tipo === 'ATD' && f.clienteId !== '' ? f.clienteId : null,
        descricao: f.descricao,
        responsavelId: f.responsavelId,
        urgente: f.urgente,
        inicio: `${f.data}T${f.hora}:00`,
        duracaoMin: f.duracaoMin || null,
        modalidade: f.modalidade,
        localOuLink: f.localOuLink,
      })
      avisosConflito.value = r.avisos ?? []
      aviso.value = 'Compromisso marcado.'
    }
    modal.value = { aberto: false, processoId: '' }
    await carregar()
    mudou()
  } catch (e) {
    erro.value = mensagem(e)
  }
}
</script>

<template>
  <div>
    <Modal :aberto="modal.aberto" titulo="Agendar" form-id="f-marcar-621" salvar-rotulo="Agendar" :erro="erro" @fechar="modal.aberto = false">
      <form id="f-marcar-621" class="formulario" @submit.prevent="marcar">
        <label>
          O que agendar
          <select v-model="form.tipo">
            <option v-for="t in TIPOS_AGENDAVEIS" :key="t" :value="t">{{ ROTULO_TIPO[t] }}{{ TIPOS_PRAZO.includes(t) ? ' (prazo)' : '' }}</option>
          </select>
        </label>
        <label>
          Processo {{ form.tipo === 'ATD' ? '(opcional)' : '' }}
          <select v-model="form.processoId" :required="form.tipo !== 'ATD'">
            <option value="">Selecione</option>
            <option v-for="p in az(processos.filter((x) => !x.concluidoEm), (x) => x.clienteNome + ' ' + x.numeroFormatado)" :key="p.id" :value="p.id">{{ p.numeroFormatado }} · {{ p.clienteNome }}</option>
          </select>
        </label>
        <label v-if="form.tipo === 'ATD'">
          Cliente {{ form.processoId === '' ? '' : '(opcional)' }}
          <select v-model="form.clienteId" :required="form.processoId === ''">
            <option value="">Selecione</option>
            <option v-for="c in az(clientes, (x) => x.nome)" :key="c.id" :value="c.id">{{ c.nome }}</option>
          </select>
        </label>
        <label>
          {{ form.tipo === 'ATD' ? 'Advogado que atenderá' : 'Responsável' }}
          <select v-model="form.responsavelId" :disabled="!podeEscolherUsuario">
            <option v-if="!podeEscolherUsuario && eu" :value="eu.id">{{ eu.nome }}</option>
            <option v-for="u in az(podeEscolherUsuario ? responsaveis : [], (x) => x.nome)" :key="u.id" :value="u.id">{{ u.nome }}</option>
          </select>
        </label>
        <template v-if="ehPrazo">
          <label>Início da contagem <input v-model="form.inicioPrazo" type="date" required /></label>
          <label>Prazo fatal <input v-model="form.prazoFatal" type="date" required /></label>
        </template>
        <template v-else>
          <label>Data <input v-model="form.data" type="date" required /></label>
          <label>Hora <input v-model="form.hora" type="time" required /></label>
          <label>Duração (min) <input v-model.number="form.duracaoMin" type="number" min="5" step="5" required /></label>
          <label>
            Modalidade
            <select v-model="form.modalidade">
              <option v-for="[valor, rotulo] in azRotulos(ROTULO_MODALIDADE)" :key="valor" :value="valor">{{ rotulo }}</option>
            </select>
          </label>
          <label>Local ou link <input v-model="form.localOuLink" maxlength="300" /></label>
        </template>
        <label>Descrição <input v-model="form.descricao" maxlength="300" /></label>
        <label class="marcar"><input v-model="form.urgente" type="checkbox" /> Urgente</label>
      </form>
    </Modal>
    <ul v-if="avisosConflito.length" class="alerta" role="status">
      <li v-for="(a, i) in avisosConflito" :key="i">
        <span aria-hidden="true">⚠</span>
        {{
          a.tipo === 'MESMO_ADVOGADO'
            ? 'Conflito: o mesmo advogado já tem ' + a.comTipo + ' nesse horário.'
            : 'Conflito: há outra audiência do escritório nesse horário.'
        }}
      </li>
    </ul>
  </div>
</template>

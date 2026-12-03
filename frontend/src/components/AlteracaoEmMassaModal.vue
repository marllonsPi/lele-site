<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { alterarEmMassa, type ItemAgenda } from '../api/agenda'
import { ApiError } from '../api/http'
import { useUsuarios } from '../composables/useUsuarios'
import { az } from '../utils/ordenacao'
import Modal from './Modal.vue'

/**
 * Alteracao em massa (so socias): novo responsavel e/ou nova data para varias tarefas, com um motivo so. Tudo ou nada:
 * se uma nao puder mudar (ex.: data depois do prazo fatal), nenhuma muda e a mensagem diz qual.
 */
const props = defineProps<{ aberto: boolean; itens: ItemAgenda[] }>()
const emit = defineEmits<{ (e: 'fechar'): void; (e: 'alterado', mensagem: string): void }>()
const { usuarios } = useUsuarios()

const responsavelId = ref<number | ''>('')
const data = ref('')
const motivo = ref('')
const erro = ref('')
const enviando = ref(false)

const pessoas = computed(() => az((usuarios.value ?? []).filter((u) => u.ativo), (u) => u.nome))
/** Menor prazo fatal entre os prazos escolhidos: a nova data nao pode passar dele. */
const limite = computed(() => props.itens.map((i) => i.prazoFatal).filter((x): x is string => !!x).sort()[0] ?? '')

watch(
  () => props.aberto,
  (a) => {
    if (a) {
      responsavelId.value = ''
      data.value = ''
      motivo.value = ''
      erro.value = ''
    }
  },
)

async function enviar() {
  erro.value = ''
  if (responsavelId.value === '' && !data.value) {
    erro.value = 'Escolha o novo responsável ou a nova data.'
    return
  }
  enviando.value = true
  try {
    const r = await alterarEmMassa({
      ids: props.itens.map((i) => i.id),
      responsavelId: responsavelId.value === '' ? null : responsavelId.value,
      data: data.value || null,
      motivo: motivo.value.trim(),
    })
    const n = r.itens.length
    emit('alterado', `${n} ${n === 1 ? 'tarefa alterada' : 'tarefas alteradas'}.` + (r.avisos.length ? ' Atenção: há conflito de horário.' : ''))
  } catch (e) {
    erro.value = e instanceof ApiError && e.detalhe ? e.detalhe : 'Não foi possível alterar as tarefas.'
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <Modal :aberto="aberto" titulo="Alteração em massa" form-id="f-em-massa" salvar-rotulo="Aplicar" :erro="erro" @fechar="emit('fechar')">
    <form id="f-em-massa" class="formulario" @submit.prevent="enviar">
      <p class="suave">
        {{ itens.length }} {{ itens.length === 1 ? 'tarefa escolhida' : 'tarefas escolhidas' }}. Deixe em branco o que não quer mudar.
        Audiências e atendimentos mantêm a hora; prazos mudam só a data de trabalho (nunca o fatal).
      </p>
      <label>
        Novo responsável
        <select v-model="responsavelId">
          <option value="">Manter o atual</option>
          <option v-for="u in pessoas" :key="u.id" :value="u.id">{{ u.nome }}</option>
        </select>
      </label>
      <label>
        Nova data
        <input v-model="data" type="date" :max="limite || undefined" />
        <small v-if="limite" class="suave">Até {{ limite.split('-').reverse().join('/') }} (menor prazo fatal escolhido).</small>
      </label>
      <label>
        Motivo (fica nas observações de cada tarefa)
        <input v-model="motivo" maxlength="500" required :disabled="enviando" />
      </label>
    </form>
  </Modal>
</template>

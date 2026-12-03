<script setup lang="ts">
import { ref, watch } from 'vue'
import { atualizarEtiqueta, criarEtiqueta, type Etiqueta } from '../api/etiquetas'
import { ApiError } from '../api/http'
import { useEtiquetas } from '../composables/useEtiquetas'
import Modal from './Modal.vue'

/** Catalogo de etiquetas (so socias): criar, renomear, trocar a cor, desativar. Nada e apagado. */
const props = defineProps<{ aberto: boolean }>()
const emit = defineEmits<{ (e: 'fechar'): void }>()
const { etiquetas, carregar } = useEtiquetas()

const novaNome = ref('')
const novaCor = ref('#2563eb')
const erro = ref('')
const aviso = ref('')
const edicao = ref<Record<number, { nome: string; cor: string }>>({})

watch(
  () => props.aberto,
  async (a) => {
    if (a) {
      erro.value = ''
      aviso.value = ''
      await carregar(true)
      edicao.value = Object.fromEntries(etiquetas.value.map((e) => [e.id, { nome: e.nome, cor: e.cor }]))
    }
  },
)

function mensagem(e: unknown) {
  return e instanceof ApiError && e.detalhe ? e.detalhe : 'Não foi possível salvar a etiqueta.'
}

async function criar() {
  erro.value = ''
  try {
    const e = await criarEtiqueta({ nome: novaNome.value.trim(), cor: novaCor.value })
    edicao.value[e.id] = { nome: e.nome, cor: e.cor }
    novaNome.value = ''
    aviso.value = `Etiqueta "${e.nome}" criada.`
    await carregar(true)
  } catch (e) {
    erro.value = mensagem(e)
  }
}

async function salvar(e: Etiqueta, ativo = e.ativo) {
  erro.value = ''
  const d = edicao.value[e.id] ?? { nome: e.nome, cor: e.cor }
  try {
    await atualizarEtiqueta(e.id, { nome: d.nome.trim(), cor: d.cor, ativo })
    aviso.value = ativo === e.ativo ? 'Etiqueta salva.' : ativo ? 'Etiqueta reativada.' : 'Etiqueta desativada: sai dos combos, mas continua onde já estava.'
    await carregar(true)
  } catch (x) {
    erro.value = mensagem(x)
  }
}
</script>

<template>
  <Modal :aberto="aberto" titulo="Etiquetas e marcadores" larg="lg" sem-rodape :erro="erro" @fechar="emit('fechar')">
    <p class="suave">Marcam processos e tarefas (ex.: Estratégico, Sensível) e servem de filtro nas Tarefas. Desativar não apaga.</p>
    <p v-if="aviso" class="ok" role="status">{{ aviso }}</p>
    <ul class="lista-etiquetas">
      <li v-for="e in etiquetas" :key="e.id" :class="{ inativa: !e.ativo }">
        <template v-if="edicao[e.id]">
          <input v-model="edicao[e.id]!.cor" type="color" :aria-label="'Cor de ' + e.nome" />
          <input v-model="edicao[e.id]!.nome" maxlength="40" :aria-label="'Nome de ' + e.nome" />
          <span class="etiqueta" :style="{ '--cor-etiqueta': edicao[e.id]!.cor }">{{ edicao[e.id]!.nome || '…' }}</span>
          <button type="button" class="botao-secundario" @click="salvar(e)">Salvar</button>
          <button type="button" class="botao-secundario" @click="salvar(e, !e.ativo)">{{ e.ativo ? 'Desativar' : 'Reativar' }}</button>
        </template>
      </li>
    </ul>
    <form class="linha-form" @submit.prevent="criar">
      <label>Nova etiqueta <input v-model="novaNome" maxlength="40" required placeholder="Ex.: Liminar" /></label>
      <label>Cor <input v-model="novaCor" type="color" /></label>
      <button type="submit" class="botao-primario">Criar</button>
    </form>
  </Modal>
</template>

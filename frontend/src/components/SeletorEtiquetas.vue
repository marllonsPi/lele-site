<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useEtiquetas } from '../composables/useEtiquetas'
import EtiquetasChips from './EtiquetasChips.vue'

/**
 * Mostra as etiquetas e, para quem pode, abre a escolha (marcar/desmarcar) com Salvar. Etiqueta desativada so aparece
 * se o item ja a tinha.
 */
const props = defineProps<{ ids?: number[] | null; podeEditar: boolean; salvar: (ids: number[]) => Promise<void> }>()
const { etiquetas } = useEtiquetas()
const editando = ref(false)
const escolhidas = ref<number[]>([])
const salvando = ref(false)
const erro = ref('')

watch(
  () => props.ids,
  (v) => {
    escolhidas.value = [...(v ?? [])]
  },
  { immediate: true },
)

const opcoes = computed(() => etiquetas.value.filter((e) => e.ativo || (props.ids ?? []).includes(e.id)))

async function confirmar() {
  salvando.value = true
  erro.value = ''
  try {
    await props.salvar([...escolhidas.value])
    editando.value = false
  } catch (e) {
    erro.value = e instanceof Error && e.message ? e.message : 'Não foi possível salvar as etiquetas.'
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <div class="seletor-etiquetas">
    <EtiquetasChips :ids="ids" />
    <button v-if="podeEditar && !editando" type="button" class="link-acao" @click="editando = true">
      {{ ids?.length ? 'Alterar etiquetas' : '+ Adicionar etiqueta ou marcador' }}
    </button>
    <fieldset v-if="editando" class="etiquetas-escolha">
      <legend>Etiquetas</legend>
      <p v-if="!opcoes.length" class="suave">Nenhuma etiqueta cadastrada. As sócias cadastram em Tarefas › Etiquetas.</p>
      <label v-for="e in opcoes" :key="e.id" class="marcar">
        <input v-model="escolhidas" type="checkbox" :value="e.id" />
        <span class="etiqueta" :style="{ '--cor-etiqueta': e.cor }">{{ e.nome }}</span>
      </label>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <div class="grupo-botoes">
        <button type="button" class="botao-primario" :disabled="salvando" @click="confirmar">Salvar etiquetas</button>
        <button type="button" class="botao-secundario" :disabled="salvando" @click="editando = false">Cancelar</button>
      </div>
    </fieldset>
  </div>
</template>

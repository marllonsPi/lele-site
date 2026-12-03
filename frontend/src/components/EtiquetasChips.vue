<script setup lang="ts">
import { computed } from 'vue'
import { useEtiquetas } from '../composables/useEtiquetas'

/** Etiquetas (marcadores) de um processo ou tarefa, como pilulas coloridas. */
const props = defineProps<{ ids?: number[] | null }>()
const { de } = useEtiquetas()
const lista = computed(() => de(props.ids))
</script>

<template>
  <span v-if="lista.length" class="etiquetas">
    <span v-for="e in lista" :key="e.id" class="etiqueta" :style="{ '--cor-etiqueta': e.cor }">{{ e.nome }}</span>
  </span>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const props = withDefaults(defineProps<{ rotulo: string; botao: string; obrigatorio?: boolean; ocupado?: boolean }>(), { obrigatorio: true })
const emit = defineEmits<{ (e: 'enviar', texto: string): void; (e: 'cancelar'): void }>()
const texto = ref('')

function enviar() {
  const t = texto.value.trim()
  if (props.ocupado || (props.obrigatorio && !t)) {
    return
  }
  emit('enviar', t)
}
</script>

<template>
  <form class="linha-form" @submit.prevent="enviar">
    <label>
      {{ rotulo }}
      <textarea v-model="texto" rows="2" maxlength="2000" :required="obrigatorio" :disabled="ocupado"></textarea>
    </label>
    <div class="grupo-botoes">
      <button type="submit" class="botao-primario" :disabled="ocupado">{{ botao }}</button>
      <button type="button" class="botao-secundario" :disabled="ocupado" @click="emit('cancelar')">Cancelar</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Marco, SituacaoMarco } from '../utils/agendaLinha'
import { rotuloRelativo } from '../utils/agendaLinha'
import { useUsuarios } from '../composables/useUsuarios'
import { formatarData } from '../utils/datas'

const props = defineProps<{ marcos: Marco[]; hoje: string; destaque?: number | null }>()
const { nome } = useUsuarios()

/** Acima da linha de "hoje" fica o que ainda vai acontecer; abaixo, o que ja aconteceu ou venceu. */
const aFrente = computed(() => props.marcos.filter((m) => m.data > props.hoje))
const ateHoje = computed(() => props.marcos.filter((m) => m.data <= props.hoje))

const ROTULO_SITUACAO: Record<SituacaoMarco, string> = {
  futuro: 'A fazer',
  hoje: 'Hoje',
  vencido: 'Vencido',
  feito: 'Concluído',
  registro: '',
}
</script>

<template>
  <ol class="linha-tempo" aria-label="Linha do tempo do processo">
    <li v-for="m in aFrente" :key="m.chave" class="marco" :class="['sit-' + m.situacao, { destaque: destaque != null && m.agendamentoId === destaque }]">
      <span class="marco-ponto" aria-hidden="true"></span>
      <div class="marco-corpo">
        <p class="marco-data">
          {{ formatarData(m.data) }}<template v-if="m.hora"> {{ m.hora }}</template>
          <span class="suave"> · {{ rotuloRelativo(m.data, hoje) }}</span>
        </p>
        <p class="marco-titulo"><b>{{ m.rotulo }}</b> <span v-if="ROTULO_SITUACAO[m.situacao]" class="selo">{{ ROTULO_SITUACAO[m.situacao] }}</span></p>
        <p>{{ m.titulo }}</p>
        <p v-if="m.detalhe" class="suave texto-livre">{{ m.detalhe }}</p>
        <p v-if="m.autorId" class="suave">{{ nome(m.autorId) }}</p>
      </div>
    </li>
    <li class="marco marco-hoje" aria-label="Hoje">
      <span class="marco-ponto" aria-hidden="true"></span>
      <div class="marco-corpo"><b>Hoje</b> <span class="suave">· {{ formatarData(hoje) }}</span></div>
    </li>
    <li v-for="m in ateHoje" :key="m.chave" class="marco" :class="['sit-' + m.situacao, { destaque: destaque != null && m.agendamentoId === destaque }]">
      <span class="marco-ponto" aria-hidden="true"></span>
      <div class="marco-corpo">
        <p class="marco-data">
          {{ formatarData(m.data) }}<template v-if="m.hora"> {{ m.hora }}</template>
          <span class="suave"> · {{ rotuloRelativo(m.data, hoje) }}</span>
        </p>
        <p class="marco-titulo"><b>{{ m.rotulo }}</b> <span v-if="ROTULO_SITUACAO[m.situacao]" class="selo">{{ ROTULO_SITUACAO[m.situacao] }}</span></p>
        <p class="texto-livre">{{ m.titulo }}</p>
        <p v-if="m.detalhe" class="suave texto-livre">{{ m.detalhe }}</p>
        <p v-if="m.autorId" class="suave">{{ nome(m.autorId) }}</p>
      </div>
    </li>
    <li v-if="marcos.length === 0" class="suave">Nada registrado ainda neste processo.</li>
  </ol>
</template>

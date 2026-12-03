<script setup lang="ts">
import { computed } from 'vue'
import { ROTULO_TIPO, type ItemAgenda } from '../api/agenda'
import { DIAS_SEMANA, diasDaSemana, gradeDoMes } from '../utils/calendario'
import { formatarHora } from '../utils/datas'

/**
 * Calendario da agenda: mes (grade domingo a sabado) ou semana (sete colunas com tudo do dia). Cada tarefa leva a
 * bolinha da cor do tipo; a borda segue a cor do status (vencido, hoje, proximo). Clicar abre a ficha.
 */
const props = defineProps<{
  itens: ItemAgenda[]
  modo: 'mes' | 'semana'
  referencia: string
  hoje: string
  rotulo: (i: ItemAgenda) => string
}>()
const emit = defineEmits<{ (e: 'abrir', id: number): void; (e: 'dia', data: string): void }>()

const VISIVEIS_NO_MES = 3

const porDia = computed(() => {
  const m = new Map<string, ItemAgenda[]>()
  for (const i of props.itens) {
    const lista = m.get(i.data) ?? []
    lista.push(i)
    m.set(i.data, lista)
  }
  for (const lista of m.values()) {
    lista.sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || Number(b.urgente) - Number(a.urgente) || a.id - b.id)
  }
  return m
})

const semanas = computed(() => (props.modo === 'mes' ? gradeDoMes(props.referencia) : [diasDaSemana(props.referencia)]))
const mesAtual = computed(() => props.referencia.substring(0, 7))

function classes(data: string) {
  return {
    'cal-hoje': data === props.hoje,
    'cal-fora': props.modo === 'mes' && data.substring(0, 7) !== mesAtual.value,
    'cal-passado': data < props.hoje,
  }
}

function itensDe(data: string): ItemAgenda[] {
  return porDia.value.get(data) ?? []
}

function situacao(i: ItemAgenda): string {
  if (i.data < props.hoje) return 'vencido'
  return i.data === props.hoje ? 'hoje' : 'futuro'
}
</script>

<template>
  <div class="calendario-agenda" :class="'modo-' + modo" role="grid" :aria-label="modo === 'mes' ? 'Calendário do mês' : 'Calendário da semana'">
    <div class="cal-cabecalho" role="row">
      <span v-for="d in DIAS_SEMANA" :key="d" role="columnheader">{{ d }}</span>
    </div>
    <div v-for="(semana, n) in semanas" :key="n" class="cal-semana" role="row">
      <div v-for="dia in semana" :key="dia" class="cal-dia" :class="classes(dia)" role="gridcell" :aria-label="dia">
        <button type="button" class="cal-numero" :title="'Ver o dia ' + dia.split('-').reverse().join('/')" @click="emit('dia', dia)">
          {{ Number(dia.substring(8)) }}
        </button>
        <ul class="cal-itens">
          <li v-for="i in modo === 'mes' ? itensDe(dia).slice(0, VISIVEIS_NO_MES) : itensDe(dia)" :key="i.id">
            <button
              type="button"
              class="cal-item"
              :class="['sit-' + situacao(i), { urgente: i.urgente }]"
              :title="ROTULO_TIPO[i.tipo] + ' · ' + rotulo(i)"
              @click="emit('abrir', i.id)"
            >
              <span class="bolinha" :class="'tipo-' + i.tipo" aria-hidden="true"></span>
              <b>{{ i.hora ? formatarHora(i.hora) : i.tipo }}</b>
              <span class="cal-texto">{{ rotulo(i) }}</span>
            </button>
          </li>
          <li v-if="modo === 'mes' && itensDe(dia).length > VISIVEIS_NO_MES">
            <button type="button" class="cal-mais" @click="emit('dia', dia)">+{{ itensDe(dia).length - VISIVEIS_NO_MES }} mais</button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

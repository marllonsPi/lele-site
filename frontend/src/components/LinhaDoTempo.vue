<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CategoriaMarco, Marco, SituacaoMarco } from '../utils/agendaLinha'
import { agruparTramitacao, rotuloRelativo } from '../utils/agendaLinha'
import { useUsuarios } from '../composables/useUsuarios'
import { formatarData } from '../utils/datas'

/**
 * Tramitacao do processo: dias do mais recente ao mais antigo; em cada dia, a cadeia de cada tarefa (publicacao ->
 * lancamento -> conferencia -> finalizacao), com situacao e responsavel. Acima da linha de "hoje" fica o que ainda vai
 * acontecer. Busca e filtro por tipo de fato.
 */
const props = defineProps<{ marcos: Marco[]; hoje: string; destaque?: number | null }>()
const { nome } = useUsuarios()

const busca = ref('')
const filtro = ref<CategoriaMarco | ''>('')

const FILTROS: { valor: CategoriaMarco | ''; rotulo: string }[] = [
  { valor: '', rotulo: 'Tudo' },
  { valor: 'publicacao', rotulo: 'Publicações' },
  { valor: 'prazo', rotulo: 'Prazos e compromissos' },
  { valor: 'conferencia', rotulo: 'Lançamentos e conferências' },
  { valor: 'nota', rotulo: 'Observações e anotações' },
]

const ROTULO_SITUACAO: Record<SituacaoMarco, string> = {
  futuro: 'A fazer',
  hoje: 'Hoje',
  vencido: 'Vencido',
  feito: 'Concluído',
  registro: '',
}

const visiveis = computed(() => {
  const q = busca.value.trim().toLowerCase()
  return props.marcos.filter(
    (m) =>
      (!filtro.value || m.categoria === filtro.value) &&
      (!q || `${m.rotulo} ${m.titulo} ${m.detalhe ?? ''} ${m.autorId ? nome(m.autorId) : ''}`.toLowerCase().includes(q)),
  )
})

const aFrente = computed(() => agruparTramitacao(visiveis.value.filter((m) => m.data > props.hoje)))
const ateHoje = computed(() => agruparTramitacao(visiveis.value.filter((m) => m.data <= props.hoje)))

function destacado(m: Marco) {
  return props.destaque != null && m.agendamentoId === props.destaque
}
</script>

<template>
  <div class="tramitacao">
    <div class="tramitacao-busca">
      <input v-model="busca" type="search" placeholder="Buscar por descrição, tipo ou pessoa" aria-label="Buscar na tramitação" />
      <select v-model="filtro" aria-label="Filtrar a tramitação">
        <option v-for="f in FILTROS" :key="f.valor" :value="f.valor">{{ f.rotulo }}</option>
      </select>
    </div>
    <ol class="linha-tempo" aria-label="Linha do tempo do processo">
      <template v-for="secao in [{ id: 'frente', dias: aFrente }, { id: 'passado', dias: ateHoje }]" :key="secao.id">
        <li v-if="secao.id === 'passado'" class="marco marco-hoje" aria-label="Hoje">
          <span class="marco-ponto" aria-hidden="true"></span>
          <div class="marco-corpo"><b>Hoje</b> <span class="suave">· {{ formatarData(hoje) }}</span></div>
        </li>
        <li v-for="dia in secao.dias" :key="secao.id + dia.data" class="dia-tramitacao">
          <p class="dia-data">
            <b>{{ formatarData(dia.data) }}</b> <span class="suave">{{ rotuloRelativo(dia.data, hoje) }}</span>
          </p>
          <ol class="cadeias">
            <li v-for="c in dia.cadeias" :key="c.chave" class="marco" :class="['sit-' + c.cabeca.situacao, { destaque: destacado(c.cabeca) }]">
              <span class="marco-ponto" aria-hidden="true"></span>
              <div class="marco-corpo">
                <p class="marco-titulo">
                  <b class="caixa-alta">{{ c.cabeca.rotulo }}</b>
                  <span v-if="c.cabeca.hora" class="suave hora">{{ c.cabeca.hora }}</span>
                  <span v-if="ROTULO_SITUACAO[c.cabeca.situacao]" class="selo" :class="'selo-' + c.cabeca.situacao">{{ ROTULO_SITUACAO[c.cabeca.situacao] }}</span>
                </p>
                <p class="texto-livre">{{ c.cabeca.titulo }}</p>
                <p v-if="c.cabeca.detalhe" class="suave texto-livre">{{ c.cabeca.detalhe }}</p>
                <p v-if="c.cabeca.autorId" class="suave">Responsável: {{ nome(c.cabeca.autorId) }}</p>
                <ul v-if="c.filhos.length" class="passos">
                  <li v-for="f in c.filhos" :key="f.chave" :class="'sit-' + f.situacao">
                    <p>
                      <b class="caixa-alta">{{ f.rotulo }}</b>
                      <span v-if="f.hora" class="suave hora">{{ f.hora }}</span>
                      <span v-if="ROTULO_SITUACAO[f.situacao]" class="selo" :class="'selo-' + f.situacao">{{ ROTULO_SITUACAO[f.situacao] }}</span>
                    </p>
                    <p class="texto-livre">{{ f.titulo }}</p>
                    <p v-if="f.detalhe" class="suave texto-livre">{{ f.detalhe }}</p>
                    <p v-if="f.autorId" class="suave">{{ nome(f.autorId) }}</p>
                  </li>
                </ul>
              </div>
            </li>
          </ol>
        </li>
      </template>
      <li v-if="marcos.length === 0" class="suave">Nada registrado ainda neste processo.</li>
      <li v-else-if="visiveis.length === 0" class="suave">Nada encontrado com esta busca.</li>
    </ol>
  </div>
</template>

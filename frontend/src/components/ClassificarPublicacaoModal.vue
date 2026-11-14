<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ROTULO_MODALIDADE, ROTULO_TIPO, TIPOS_PRAZO, type Modalidade, type TipoAgendamento } from '../api/agenda'
import { listarProcessos, type Processo } from '../api/cadastros'
import { buscarPublicacao, classificarComoAudiencia, classificarPublicacao, type Publicacao } from '../api/publicacoes'
import { ApiError } from '../api/http'
import Modal from './Modal.vue'
import { useSessao } from '../composables/useSessao'
import { useUsuarios } from '../composables/useUsuarios'
import { hojeIso } from '../utils/datas'
import { az, azPor, azRotulos } from '../utils/ordenacao'
import { somarDiasUteis, sugerir } from '../utils/sugestaoPublicacao'

/** Classifica uma publicacao como prazo ou audiencia. Usado na tela Publicacoes e na barra lateral da agenda. */
const props = defineProps<{ publicacao: Publicacao; aberto: boolean }>()
const emit = defineEmits<{ (e: 'fechar'): void; (e: 'classificada', mensagem: string): void }>()

const { eu } = useSessao()
const { usuarios, carregar: carregarUsuarios } = useUsuarios()
const processos = ref<Processo[]>([])
const erro = ref('')
const motivosAuto = ref<string[]>([])
const form = ref(formVazio())
const responsaveis = computed(() => (usuarios.value ?? []).filter((u) => u.ativo))

function formVazio() {
  return {
    tipo: 'CON' as TipoAgendamento,
    processoId: '' as number | '',
    responsavelId: eu.value?.id ?? 0,
    urgente: false,
    descricao: '',
    inicioPrazo: hojeIso(),
    prazoFatal: hojeIso(15),
    data: hojeIso(),
    hora: '10:00',
    duracaoMin: 60,
    modalidade: 'PRESENCIAL' as Modalidade,
    localOuLink: '',
  }
}

function mensagem(e: unknown): string {
  return e instanceof ApiError && e.detalhe ? e.detalhe : 'Não foi possível concluir a operação.'
}

watch(
  () => props.aberto,
  async (aberto) => {
    if (!aberto) {
      return
    }
    erro.value = ''
    const p = props.publicacao
    form.value = { ...formVazio(), processoId: p.processoId ?? '', descricao: p.resumo?.slice(0, 300) ?? '' }
    motivosAuto.value = []
    try {
      await carregarUsuarios()
      if (processos.value.length === 0) {
        processos.value = ((await listarProcessos()) ?? []).filter((x) => x.ativo && !x.concluidoEm)
      }
      // preenche sozinho a partir do texto integral; a socia confere e ajusta
      const texto = p.conteudo ?? (await buscarPublicacao(p.id)).conteudo ?? p.resumo ?? ''
      if (!texto) {
        return
      }
      const s = sugerir(texto)
      const inicio = somarDiasUteis(p.dataPublicacao, 1)
      form.value = {
        ...form.value,
        tipo: s.tipo,
        urgente: s.urgente,
        descricao: s.descricao,
        inicioPrazo: inicio,
        prazoFatal: s.dias ? somarDiasUteis(inicio, s.dias - 1) : form.value.prazoFatal,
      }
      motivosAuto.value = s.motivos
    } catch (e) {
      erro.value = mensagem(e)
    }
  },
)

async function classificar() {
  const f = form.value
  const p = props.publicacao
  erro.value = ''
  try {
    if (f.tipo === 'AUD') {
      await classificarComoAudiencia(p.id, {
        processoId: f.processoId === '' ? null : f.processoId,
        responsavelId: f.responsavelId,
        urgente: f.urgente,
        descricao: f.descricao,
        inicio: `${f.data}T${f.hora}`,
        duracaoMin: f.duracaoMin,
        modalidade: f.modalidade,
        localOuLink: f.localOuLink,
      })
    } else {
      await classificarPublicacao(p.id, {
        tipo: f.tipo,
        processoId: f.processoId === '' ? null : f.processoId,
        responsavelId: f.responsavelId,
        urgente: f.urgente,
        descricao: f.descricao,
        inicioPrazo: f.inicioPrazo,
        prazoFatal: f.prazoFatal,
      })
    }
    emit(
      'classificada',
      f.tipo === 'AUD' ? 'Publicação classificada: audiência marcada na Agenda.' : 'Publicação classificada: o prazo aguarda a conferência de outra pessoa.',
    )
  } catch (e) {
    erro.value = mensagem(e)
  }
}
</script>

<template>
  <Modal :aberto="aberto" titulo="Classificar publicação" form-id="f-classificarp" :salvar-rotulo="form.tipo === 'AUD' ? 'Marcar audiência' : 'Criar prazo'" :erro="erro" @fechar="emit('fechar')">
    <form id="f-classificarp" class="formulario" @submit.prevent="classificar">
      <p v-if="motivosAuto.length" class="suave largo">
        Preenchido automaticamente a partir do texto ({{ motivosAuto.join('; ') }}). Confira antes de salvar; feriados não são considerados.
      </p>
      <label>
        Tipo
        <select v-model="form.tipo">
          <option v-for="t in azPor([...TIPOS_PRAZO, 'AUD' as TipoAgendamento], ROTULO_TIPO)" :key="t" :value="t">{{ t }} · {{ ROTULO_TIPO[t] }}</option>
        </select>
      </label>
      <label>
        Processo
        <select v-model="form.processoId" :required="!publicacao.processoId">
          <option value="">{{ publicacao.processoId ? 'Já vinculado' : 'Selecione' }}</option>
          <option v-for="x in az(processos, (x) => x.clienteNome + ' ' + x.numeroFormatado)" :key="x.id" :value="x.id">{{ x.numeroFormatado }} · {{ x.clienteNome }}</option>
        </select>
      </label>
      <label>
        Responsável
        <select v-model="form.responsavelId" required>
          <option v-for="u in az(responsaveis, (x) => x.nome)" :key="u.id" :value="u.id">{{ u.nome }}</option>
        </select>
      </label>
      <template v-if="form.tipo === 'AUD'">
        <label>Data da audiência <input v-model="form.data" type="date" required /></label>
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
      <template v-else>
        <label>Início do prazo <input v-model="form.inicioPrazo" type="date" required /></label>
        <label>Prazo fatal <input v-model="form.prazoFatal" type="date" required /></label>
      </template>
      <label>Descrição <input v-model="form.descricao" maxlength="300" /></label>
      <label class="marcar"><input v-model="form.urgente" type="checkbox" /> Urgente</label>
    </form>
  </Modal>
</template>

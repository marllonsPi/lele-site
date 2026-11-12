<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessao } from '../composables/useSessao'
import { useTour } from '../composables/useTour'

const { eu } = useSessao()
const { ativo, indice, passos, passo, ultimo, proximo, anterior, encerrar } = useTour()
const roteador = useRouter()
const rota = useRoute()

const cartao = ref<HTMLElement | null>(null)
const alvoRect = ref<{ top: number; left: number; width: number; height: number } | null>(null)
const largura = ref(window.innerWidth)
const altura = ref(window.innerHeight)
const MARGEM = 8

let geracao = 0

async function esperarAlvo(seletor: string): Promise<HTMLElement | null> {
  for (let i = 0; i < 20; i++) {
    const el = document.querySelector<HTMLElement>(seletor)
    if (el && el.getClientRects().length > 0) return el
    await new Promise((r) => setTimeout(r, 50))
  }
  return null
}

function medir(el: HTMLElement | null) {
  if (!el) {
    alvoRect.value = null
    return
  }
  const r = el.getBoundingClientRect()
  alvoRect.value = { top: r.top - MARGEM, left: r.left - MARGEM, width: r.width + MARGEM * 2, height: r.height + MARGEM * 2 }
}

async function posicionar() {
  const minha = ++geracao
  const p = passo.value
  if (!p) return
  if (p.rota && rota.path !== p.rota) await roteador.push(p.rota)
  await nextTick()
  const el = p.alvo ? await esperarAlvo(p.alvo) : null
  if (minha !== geracao) return
  if (el) el.scrollIntoView({ block: 'nearest', behavior: 'auto' })
  medir(el)
  await nextTick()
  cartao.value?.focus({ preventScroll: true })
}

function reajustar() {
  largura.value = window.innerWidth
  altura.value = window.innerHeight
  const p = passo.value
  if (p?.alvo) medir(document.querySelector<HTMLElement>(p.alvo))
}

function teclas(e: KeyboardEvent) {
  if (!ativo.value) return
  if (e.key === 'Escape') {
    e.preventDefault()
    encerrar(eu.value)
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    proximo(eu.value)
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    anterior()
  }
}

watch([passo, ativo], posicionar)

const estiloFoco = computed(() => {
  const r = alvoRect.value
  return r ? { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` } : undefined
})

/** Celular: cartao fixo embaixo. Desktop: ao lado do alvo quando cabe, senao centralizado. */
const estiloCartao = computed(() => {
  const r = alvoRect.value
  const larg = 340
  if (largura.value < 720) return { left: '0.75rem', right: '0.75rem', bottom: '0.75rem' }
  if (!r) return { left: `${(largura.value - larg) / 2}px`, top: `${Math.max(40, altura.value / 2 - 120)}px`, width: `${larg}px` }
  if (r.left + r.width + 16 + larg < largura.value) {
    return { left: `${r.left + r.width + 16}px`, top: `${Math.min(Math.max(16, r.top), altura.value - 280)}px`, width: `${larg}px` }
  }
  return { left: `${Math.max(16, Math.min(r.left, largura.value - larg - 16))}px`, top: `${Math.min(r.top + r.height + 16, altura.value - 280)}px`, width: `${larg}px` }
})

onMounted(() => {
  window.addEventListener('keydown', teclas)
  window.addEventListener('resize', reajustar)
  window.addEventListener('scroll', reajustar, true)
  if (ativo.value) posicionar()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', teclas)
  window.removeEventListener('resize', reajustar)
  window.removeEventListener('scroll', reajustar, true)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="ativo && passo" class="tour" data-testid="tour">
      <div v-if="!alvoRect" class="tour-veu" @click="encerrar(eu)" />
      <div v-else class="tour-foco" :style="estiloFoco" aria-hidden="true" />
      <div
        ref="cartao"
        class="tour-cartao"
        :style="estiloCartao"
        role="dialog"
        aria-live="polite"
        aria-labelledby="tour-titulo"
        tabindex="-1"
      >
        <p class="tour-contagem suave">Passo {{ indice + 1 }} de {{ passos.length }}</p>
        <h2 id="tour-titulo">{{ passo.titulo }}</h2>
        <p>{{ passo.texto }}</p>
        <div class="tour-acoes">
          <button type="button" class="botao-link" @click="encerrar(eu)">{{ ultimo ? 'Fechar' : 'Pular tour' }}</button>
          <span class="tour-espaco" />
          <button v-if="indice > 0" type="button" class="botao-secundario" @click="anterior()">Voltar</button>
          <button type="button" class="botao-primario" @click="proximo(eu)">{{ ultimo ? 'Concluir' : 'Próximo' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.tour { position: fixed; inset: 0; z-index: 200; }
.tour-veu { position: fixed; inset: 0; background: rgb(0 0 0 / 0.6); }
.tour-foco { position: fixed; border-radius: 10px; box-shadow: 0 0 0 9999px rgb(0 0 0 / 0.6), 0 0 0 2px var(--cor-primaria, #c9a24b); pointer-events: none; transition: all 0.2s ease; }
.tour-cartao { position: fixed; background: var(--cor-superficie, #fffdf9); color: var(--cor-texto, #2a241c); border: 1px solid var(--cor-borda, #ddd3c3); border-radius: 12px; padding: 1rem 1.1rem; box-shadow: 0 12px 40px rgb(0 0 0 / 0.45); max-width: calc(100vw - 1.5rem); outline: none; }
.tour-cartao h2 { margin: 0.1rem 0 0.4rem; font-size: 1.1rem; }
.tour-cartao p { margin: 0.3rem 0; line-height: 1.45; }
.tour-contagem { font-size: 0.8rem; margin: 0; }
.tour-acoes { display: flex; gap: 0.5rem; align-items: center; margin-top: 0.8rem; flex-wrap: wrap; }
.tour-espaco { flex: 1; }
@media (prefers-reduced-motion: reduce) { .tour-foco { transition: none; } }
</style>

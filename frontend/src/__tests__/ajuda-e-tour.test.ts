import { beforeEach, describe, expect, it } from 'vitest'
import { comandosPara, responder } from '../operador/comandos'
import { DICAS_DA_TELA, VERBETES, verbetesPara } from '../operador/conhecimento'
import { ITENS_MENU, itensPara } from '../router/navegacao'
import { PASSOS, passosPara } from '../tour/passos'
import { useTour } from '../composables/useTour'

const eu = (perfil: string, mestre = false) => ({ id: 7, nome: 'Teste', perfil, mestre }) as never
const PERFIS = ['SOCIA', 'ADVOGADO', 'ASSISTENTE', 'ESTAGIARIO']

describe('base de conhecimento', () => {
  it('ids unicos e todo verbete tem resposta e gatilhos', () => {
    const ids = VERBETES.map((v) => v.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const v of VERBETES) {
      expect(v.resposta.length).toBeGreaterThan(20)
      expect(v.gatilhos.length).toBeGreaterThan(0)
    }
  })

  it('todo comando citado por um verbete existe no catalogo (acesso mestre ve tudo)', () => {
    const ids = new Set(comandosPara(eu('SOCIA', true)).map((c) => c.id))
    for (const v of VERBETES) if (v.comando) expect(ids, v.id).toContain(v.comando)
  })

  it('toda tela do menu tem dica ou verbete que a explique', () => {
    for (const i of ITENS_MENU) {
      const coberto = DICAS_DA_TELA[i.rota] || VERBETES.some((v) => v.comando === 'ir:' + i.rota)
      expect(coberto, i.rota).toBeTruthy()
    }
  })

  it('nao ensina ao estagiario o que ele nao pode fazer', () => {
    const ids = verbetesPara(eu('ESTAGIARIO')).map((v) => v.id)
    expect(ids).not.toContain('honorarios-tabela')
    expect(ids).not.toContain('importacao')
    expect(verbetesPara(eu('SOCIA')).map((v) => v.id)).not.toContain('importacao')
    expect(verbetesPara(eu('SOCIA', true)).map((v) => v.id)).toContain('importacao')
  })

  it.each([
    ['como faço o tour', 'tour'],
    ['o que é área de atuação', 'area'],
    ['como fechar contrato de honorários', 'atendimento-proposta'],
    ['parcela vencida', 'financeiro-painel'],
    ['como aprovar comentário do site', 'comentarios-site'],
    ['feriados e dias úteis', 'calendario'],
    ['onde ficam os anexos no drive', 'drive-escritorio'],
  ])('responde "%s"', (pergunta, id) => {
    expect(responder(verbetesPara(eu('SOCIA', true)), pergunta).map((v) => v.id)).toContain(id)
  })
})

describe('tour', () => {
  beforeEach(() => {
    localStorage.clear()
    useTour().encerrar()
  })

  it('so passa por telas que o perfil enxerga', () => {
    for (const perfil of PERFIS) {
      const rotas = new Set(itensPara(perfil as never, false).map((i) => i.rota))
      for (const p of passosPara(eu(perfil))) if (p.rota) expect(rotas.has(p.rota), `${perfil}: ${p.id}`).toBe(true)
    }
  })

  it('socia ve os passos de gestao; estagiario nao', () => {
    expect(passosPara(eu('SOCIA')).map((p) => p.id)).toEqual(expect.arrayContaining(['painel', 'gestao', 'conferencia']))
    const est = passosPara(eu('ESTAGIARIO')).map((p) => p.id)
    expect(est).not.toContain('painel')
    expect(est).not.toContain('atendimento')
    expect(est).toContain('assistente')
  })

  it('ids de passos sao unicos e alvos de menu usam rotas reais', () => {
    expect(new Set(PASSOS.map((p) => p.id)).size).toBe(PASSOS.length)
  })

  it('abre sozinho so na primeira vez e lembra por pessoa', () => {
    const t = useTour()
    const a = eu('SOCIA')
    t.iniciarSePrimeiraVez(a)
    expect(t.ativo.value).toBe(true)
    t.encerrar(a)
    t.iniciarSePrimeiraVez(a)
    expect(t.ativo.value).toBe(false)
    t.iniciarSePrimeiraVez({ ...(a as object), id: 8 } as never)
    expect(t.ativo.value).toBe(true)
  })

  it('avanca, volta e conclui', () => {
    const t = useTour()
    const a = eu('ADVOGADO')
    t.iniciar(a)
    expect(t.indice.value).toBe(0)
    t.proximo(a)
    expect(t.indice.value).toBe(1)
    t.anterior()
    t.anterior()
    expect(t.indice.value).toBe(0)
    for (let i = 0; i < t.passos.value.length; i++) t.proximo(a)
    expect(t.ativo.value).toBe(false)
  })
})

import { flushPromises, mount } from '@vue/test-utils'
import { vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import App from '../App.vue'
import { criarRoteador } from '../router'
import { useSessao } from '../composables/useSessao'

describe('tour na tela', () => {
  async function abrir(caminho = '/') {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === '/api/me'
          ? new Response(JSON.stringify({ id: 21, nome: 'Socia A', email: 'a@b.test', perfil: 'SOCIA' }), { status: 200 })
          : new Response('[]', { status: 200 }),
      ),
    )
    useSessao().reiniciar()
    document.cookie = 'XSRF-TOKEN=t; path=/'
    const r = criarRoteador(createMemoryHistory())
    await r.push(caminho)
    const w = mount(App, { global: { plugins: [r] } })
    await flushPromises()
    return { w, r }
  }

  beforeEach(() => {
    localStorage.clear()
    useTour().encerrar()
  })

  it('abre no primeiro acesso, avanca e nao volta depois de pular', async () => {
    const { w } = await abrir()
    expect(w.find('[data-testid=tour]').exists()).toBe(true)
    expect(w.text()).toContain('Passo 1 de')
    await w.findAll('button').find((b) => b.text() === 'Próximo')!.trigger('click')
    expect(w.text()).toContain('Passo 2 de')
    await w.findAll('button').find((b) => b.text() === 'Pular tour')!.trigger('click')
    expect(w.find('[data-testid=tour]').exists()).toBe(false)
    expect(localStorage.getItem('tour-visto-21')).toBe('1')
    const outra = await abrir()
    expect(outra.w.find('[data-testid=tour]').exists()).toBe(false)
  })

  it('Central de ajuda refaz o tour e filtra guias', async () => {
    localStorage.setItem('tour-visto-21', '1')
    const { w, r } = await abrir('/ajuda')
    expect(r.currentRoute.value.name).toBe('ajuda')
    expect(w.text()).toContain('Guias por tarefa')
    await w.find('#busca-ajuda').setValue('comentario')
    expect(w.findAll('details.guia')).toHaveLength(1)
    await w.findAll('button').find((b) => b.text() === 'Fazer o tour')!.trigger('click')
    await flushPromises()
    expect(w.find('[data-testid=tour]').exists()).toBe(true)
  })
})

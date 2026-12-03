import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import TarefasPainel from '../components/TarefasPainel.vue'
import InicioView from '../views/InicioView.vue'
import { agruparTramitacao, type Marco } from '../utils/agendaLinha'
import { hojeIso } from '../utils/datas'
import { item, logarComo } from './helpers'

const m = vi.hoisted(() => ({
  carregarTarefas: vi.fn(),
  carregarAgenda: vi.fn(),
  carregarAgendaEquipe: vi.fn(),
  carregarProcessos: vi.fn(),
  carregarPendentesConferencia: vi.fn(),
  alterarEmMassa: vi.fn(),
}))
vi.mock('../api/agenda', async (original) => ({ ...(await original<typeof import('../api/agenda')>()), ...m }))
vi.mock('../api/publicacoes', async (original) => ({
  ...(await original<typeof import('../api/publicacoes')>()),
  listarPublicacoes: vi.fn().mockResolvedValue([]),
  carregarPainel: vi.fn().mockRejectedValue(new Error('sem painel')),
}))
vi.mock('../api/etiquetas', () => ({ listarEtiquetas: vi.fn().mockResolvedValue([]) }))

const hoje = hojeIso()

async function montar(perfil: 'SOCIA' | 'ADVOGADO' = 'ADVOGADO', componente: object = TarefasPainel) {
  await logarComo({ id: 3, nome: 'Advogada C', email: 'c@t.test', perfil })
  const r = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/agenda/:id?', name: 'agenda', component: { template: '<div />' } },
      { path: '/:x(.*)*', component: { template: '<div />' } },
    ],
  })
  await r.push('/')
  const w = mount(componente, { global: { plugins: [r] } })
  await flushPromises()
  return { w, r }
}

describe('Tarefas (lista e calendario)', () => {
  beforeEach(() => {
    localStorage.clear()
    Object.values(m).forEach((f) => f.mockReset())
    m.carregarTarefas.mockResolvedValue([
      item({ id: 1, tipo: 'CON', data: hoje, descricao: 'Contestação' }),
      item({ id: 2, tipo: 'AUD', data: hoje, hora: '14:00:00', descricao: 'Audiência', prazoFatal: null }),
      item({ id: 3, tipo: 'REP', data: hoje, urgente: true, descricao: 'Réplica' }),
    ])
    m.carregarProcessos.mockResolvedValue([])
    m.carregarAgenda.mockResolvedValue([])
    m.carregarAgendaEquipe.mockResolvedValue([])
    m.carregarPendentesConferencia.mockResolvedValue([])
  })

  it('lista o periodo, conta e filtra por tipo e urgencia', async () => {
    const { w } = await montar()
    const pedido = m.carregarTarefas.mock.calls[0]![0]
    expect(pedido.equipe).toBe(false)
    expect(pedido.de <= hoje && pedido.ate >= hoje).toBe(true)
    expect(w.text()).toContain('3 tarefas filtradas')
    await w.findAll('button').find((b) => b.text().startsWith('Filtros'))!.trigger('click')
    await w.find('select[aria-label=Tipo]').setValue('AUD')
    expect(w.text()).toContain('1 tarefa filtrada')
    await w.find('select[aria-label=Tipo]').setValue('')
    await w.find('.tarefas-filtros input[type=checkbox]').setValue(true)
    expect(w.findAll('.linha-tarefa')).toHaveLength(1)
    expect(w.find('.contagem-filtro').text()).toBe('1')
  })

  it('calendario do mes mostra as tarefas no dia e abre a ficha', async () => {
    const { w, r } = await montar()
    await w.findAll('button').find((b) => b.text().includes('Calendário'))!.trigger('click')
    await flushPromises()
    const dia = w.find(`.cal-dia[aria-label="${hoje}"]`)
    expect(dia.classes()).toContain('cal-hoje')
    expect(dia.findAll('.cal-item')).toHaveLength(3)
    expect(dia.text()).toContain('14:00')
    await dia.find('.cal-item').trigger('click')
    await flushPromises()
    expect(r.currentRoute.value.name).toBe('agenda')
    expect(localStorage.getItem('tarefas-visao')).toBe('calendario')
  })

  it('so socia ve a equipe e faz alteracao em massa com motivo', async () => {
    const adv = await montar('ADVOGADO')
    expect(adv.w.text()).not.toContain('Alteração em massa')
    m.alterarEmMassa.mockResolvedValue({ itens: [item({ id: 1 }), item({ id: 3 })], avisos: [] })
    const { w } = await montar('SOCIA')
    await w.find('select[aria-label="Agenda de"]').setValue('equipe')
    await flushPromises()
    expect(m.carregarTarefas.mock.lastCall![0].equipe).toBe(true)
    await w.find('.alteracao-massa input').setValue(true)
    const caixas = w.findAll('tbody input[type=checkbox]')
    await caixas[0]!.setValue(true)
    await caixas[2]!.setValue(true)
    await w.findAll('button').find((b) => b.text() === 'Alterar 2 tarefas')!.trigger('click')
    await flushPromises()
    await w.find('#f-em-massa input[type=date]').setValue(hoje)
    await w.find('#f-em-massa input[required]').setValue('Férias')
    await w.find('#f-em-massa').trigger('submit')
    await flushPromises()
    expect(m.alterarEmMassa).toHaveBeenCalledWith({ ids: [1, 3], responsavelId: null, data: hoje, motivo: 'Férias' })
    expect(w.text()).toContain('2 tarefas alteradas')
    w.unmount()
  })
})

describe('Inicio: atrasadas e vencimentos', () => {
  it('conta por faixa de dias e lista as atrasadas', async () => {
    m.carregarAgenda.mockResolvedValue([
      item({ id: 1, data: hojeIso(-2), statusVisual: 'VERMELHO', providencia: 'Elaborar peça' }),
      item({ id: 2, data: hoje, statusVisual: 'AMARELO' }),
      item({ id: 3, data: hojeIso(1), statusVisual: 'VERDE' }),
      item({ id: 4, data: hojeIso(2) }),
      item({ id: 5, data: hojeIso(5) }),
      item({ id: 6, data: hojeIso(9) }),
    ])
    m.carregarPendentesConferencia.mockResolvedValue([])
    const { w } = await montar('ADVOGADO', InicioView)
    const numeros = w.findAll('.vencimento-numero').map((n) => n.text())
    expect(numeros).toEqual(['1', '1', '1', '2'])
    expect(w.find('.atrasadas-numero').text()).toBe('1')
    expect(w.find('.atrasada').text()).toContain('Elaborar peça')
    expect(w.find('.atrasada').text()).toContain('2 dias atrasada')
    expect(w.text()).not.toContain('Equipe')
  })
})

describe('tramitacao', () => {
  const marco = (p: Partial<Marco>): Marco => ({
    chave: Math.random().toString(), data: '2026-11-10', hora: null, situacao: 'registro', rotulo: 'x', titulo: 't',
    detalhe: null, autorId: null, agendamentoId: null, ...p,
  })

  it('agrupa por dia e encadeia os passos da mesma tarefa com a publicacao na frente', () => {
    const dias = agruparTramitacao([
      marco({ data: '2026-11-12', rotulo: 'Prazo interno', categoria: 'prazo', agendamentoId: 1 }),
      marco({ rotulo: 'Lançamento', categoria: 'conferencia', agendamentoId: 1 }),
      marco({ rotulo: 'Publicação', categoria: 'publicacao', agendamentoId: 1 }),
      marco({ rotulo: 'Conferência do prazo', categoria: 'conferencia', agendamentoId: 1 }),
      marco({ rotulo: 'Anotação', categoria: 'nota' }),
    ])
    expect(dias.map((d) => d.data)).toEqual(['2026-11-12', '2026-11-10'])
    const cadeia = dias[1]!.cadeias[0]!
    expect(cadeia.cabeca.rotulo).toBe('Publicação')
    expect(cadeia.filhos.map((f) => f.rotulo)).toEqual(['Lançamento', 'Conferência do prazo'])
    expect(dias[1]!.cadeias).toHaveLength(2)
  })
})

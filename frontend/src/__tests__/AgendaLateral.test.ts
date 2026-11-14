import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AgendaLateral from '../components/AgendaLateral.vue'
import { useAgendaLateral } from '../composables/useAgendaLateral'
import { hojeIso } from '../utils/datas'
import { item, logarComo } from './helpers'

const m = vi.hoisted(() => ({ carregarAgenda: vi.fn(), carregarProcessos: vi.fn() }))
const pubs = vi.hoisted(() => ({ listarPublicacoes: vi.fn() }))
vi.mock('../api/publicacoes', async (original) => ({ ...(await original<typeof import('../api/publicacoes')>()), ...pubs }))
vi.mock('../api/agenda', async (original) => ({ ...(await original<typeof import('../api/agenda')>()), ...m }))

async function montar(perfil: 'SOCIA' | 'ADVOGADO' = 'ADVOGADO') {
  await logarComo({ id: 3, nome: 'Advogada C', email: 'c@t.test', perfil })
  const r = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/agenda/:id?', name: 'agenda', component: { template: '<div/>' } }],
  })
  await r.push('/agenda')
  const w = mount(AgendaLateral, { global: { plugins: [r] } })
  await flushPromises()
  return { w, r }
}

describe('AgendaLateral', () => {
  beforeEach(() => {
    Object.values(m).forEach((f) => f.mockReset())
    m.carregarProcessos.mockResolvedValue([
      { id: 1, numeroFormatado: '0000001-31.2025.8.07.0001', tribunal: 'TJDFT', clienteId: 1, clienteNome: 'Cliente Ficticio', advogadoId: 3, ativo: true },
    ])
    m.carregarAgenda.mockResolvedValue([
      item({ id: 1, descricao: 'Vencida', data: hojeIso(-2) }),
      item({ id: 2, descricao: 'De hoje', data: hojeIso() }),
      item({ id: 3, descricao: 'Em breve', data: hojeIso(3) }),
      item({ id: 4, descricao: 'Distante', data: hojeIso(30) }),
    ])
    pubs.listarPublicacoes.mockResolvedValue([
      { id: 1, processoId: 1, numeroProcesso: '1', numeroFormatado: '0000001-31.2025.8.07.0001', dataPublicacao: hojeIso(-1), estado: 'CLASSIFICADA', resumo: 'x', tribunal: 'T' },
      { id: 2, processoId: null, numeroProcesso: '2', numeroFormatado: null, dataPublicacao: hojeIso(-1), estado: 'A_CLASSIFICAR', resumo: 'Intimacao', tribunal: 'T' },
    ])
    useAgendaLateral().itens.value = []
    useAgendaLateral().processos.value = []
  })

  it('separa vencidos, hoje e proximos com contagem e nome do cliente', async () => {
    const { w } = await montar()
    const faixas = ['vencidos', 'hoje', 'proximos', 'adiante'].map((k) => w.find('.faixa-' + k))
    expect(faixas.map((f) => f.find('.contagem').text())).toEqual(['1', '1', '1', '1'])
    expect(faixas[0]!.text()).toContain('Vencida')
    expect(faixas[0]!.text()).toContain('Cliente Ficticio')
    expect(faixas[1]!.text()).toContain('De hoje')
    expect(faixas[2]!.text()).toContain('Em breve')
  })

  it('clicar num item abre o detalhe do processo na rota', async () => {
    const { w, r } = await montar()
    await w.find('.faixa-hoje button.agenda-linha').trigger('click')
    await flushPromises()
    expect(r.currentRoute.value.params.id).toBe('2')
  })

  it('busca filtra por cliente e so socia ve a agenda de outra pessoa', async () => {
    const { w } = await montar()
    await w.find('input[type=search]').setValue('zzz')
    expect(w.findAll('.faixa-vencidos button, .faixa-hoje button, .faixa-proximos button, .faixa-adiante button')).toHaveLength(0)
    expect(w.text()).not.toContain('Ver agenda de')
    expect((await montar('SOCIA')).w.text()).toContain('Ver agenda de')
  })

  it('mostra movimentacao sem aviso ao cliente e a fila a classificar (so socia)', async () => {
    const { w } = await montar('SOCIA')
    expect(w.find('.faixa-cliente').text()).toContain('Cliente Ficticio')
    expect(w.find('.faixa-classificar').text()).toContain('Cliente não identificado')
    const adv = await montar('ADVOGADO')
    expect(adv.w.find('.faixa-classificar').exists()).toBe(false)
  })

  it('exporta a agenda da pessoa em Excel e PDF', async () => {
    const { w } = await montar('ADVOGADO')
    const links = w.findAll('.agenda-exportar a')
    expect(links.map((l) => l.text())).toEqual(['Excel', 'PDF'])
    expect(links[0]!.attributes('href')).toMatch(/^\/api\/relatorios\/internos\/AGENDA_SEMANA\/xlsx\?.*usuarioId=3/)
    expect(links[1]!.attributes('href')).toContain('/AGENDA_SEMANA/pdf')
  })

  it('cada item mostra as iniciais do responsavel', async () => {
    const { w } = await montar()
    expect(w.find('.faixa-hoje .responsavel-sigla').text()).toContain('Responsável:')
  })
})

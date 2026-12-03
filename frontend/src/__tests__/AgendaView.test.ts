import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import AgendaView from '../views/AgendaView.vue'
import { useAgendaLateral } from '../composables/useAgendaLateral'
import { item, logarComo } from './helpers'

const m = vi.hoisted(() => ({
  carregarAgenda: vi.fn(),
  finalizar: vi.fn(),
  carregarProcessos: vi.fn(),
  carregarObservacoes: vi.fn(),
  carregarAnexos: vi.fn(),
  carregarHistoricoConferencia: vi.fn(),
  carregarLinhaDoTempo: vi.fn(),
  anotarNoProcesso: vi.fn(),
  concluirProcesso: vi.fn(),
  marcarClienteAtualizado: vi.fn(),
  reabrirProcesso: vi.fn(),
  reagendar: vi.fn(),
  definirProvidencia: vi.fn(),
  carregarTarefas: vi.fn(),
  etiquetarAgendamento: vi.fn(),
}))
vi.mock('../api/agenda', async (original) => ({ ...(await original<typeof import('../api/agenda')>()), ...m }))
vi.mock('../api/etiquetas', async (original) => ({
  ...(await original<typeof import('../api/etiquetas')>()),
  listarEtiquetas: vi.fn().mockResolvedValue([{ id: 7, nome: 'Estratégico', cor: '#2563eb', ativo: true }]),
}))
vi.mock('../api/publicacoes', async (original) => ({ ...(await original<typeof import('../api/publicacoes')>()), listarPublicacoes: vi.fn().mockResolvedValue([]) }))

async function montar(id: number | null, perfil: 'SOCIA' | 'ADVOGADO' = 'ADVOGADO') {
  await logarComo({ id: 3, nome: 'Advogada C', email: 'c@t.test', perfil })
  const r = createRouter({ history: createMemoryHistory(), routes: [{ path: '/agenda/:id?', name: 'agenda', component: AgendaView }] })
  await r.push(id ? `/agenda/${id}` : '/agenda')
  const w = mount(AgendaView, { global: { plugins: [r] } })
  await flushPromises()
  return w
}

describe('AgendaView (detalhe do processo)', () => {
  beforeEach(() => {
    Object.values(m).forEach((f) => f.mockReset())
    const lista = [item({ id: 1, tipo: 'CON', descricao: 'Contestação' }), item({ id: 2, tipo: 'ATD', descricao: 'Consulta', hora: '09:00:00' })]
    m.carregarAgenda.mockResolvedValue(lista)
    m.carregarTarefas.mockResolvedValue(lista)
    m.carregarProcessos.mockResolvedValue([
      { id: 1, numeroFormatado: '0000001-31.2025.8.07.0001', tribunal: 'TJDFT', clienteId: 1, clienteNome: 'Cliente Ficticio', advogadoId: 3, ativo: true },
    ])
    m.carregarObservacoes.mockResolvedValue([])
    m.carregarAnexos.mockResolvedValue([])
    m.carregarHistoricoConferencia.mockResolvedValue([])
    m.carregarLinhaDoTempo.mockImplementation(async (id: number) => ({
      agendamentoId: id, processoId: 1, itens: lista, eventos: [],
    }))
    useAgendaLateral().itens.value = []
  })

  it('sem item escolhido mostra a lista de tarefas do periodo', async () => {
    const w = await montar(null)
    expect(m.carregarTarefas).toHaveBeenCalled()
    expect(w.text()).toContain('2 tarefas filtradas')
    expect(w.findAll('.linha-tarefa')).toHaveLength(2)
  })

  it('mostra processo, cliente e linha do tempo do item aberto', async () => {
    await useAgendaLateral().carregar()
    const w = await montar(1)
    expect(m.carregarLinhaDoTempo).toHaveBeenCalledWith(1)
    expect(w.text()).toContain('Cliente Ficticio')
    expect(w.text()).toContain('0000001-31.2025.8.07.0001')
    expect(w.find('.linha-tempo').exists()).toBe(true)
    expect(w.find('.ficha-rodape').text()).toContain('Concluído')
  })

  it('finaliza prazo direto e atendimento pede o resumo', async () => {
    m.finalizar.mockImplementation(async (id: number) => item({ id, status: 'EM_CONFERENCIA_SOCIA' }))
    const w = await montar(1)
    await w.find('.ficha-rodape input[type=checkbox]').setValue(true)
    await flushPromises()
    expect(m.finalizar).toHaveBeenCalledWith(1, undefined)

    const w2 = await montar(2)
    await w2.find('.ficha-rodape input[type=checkbox]').setValue(true)
    expect(m.finalizar).toHaveBeenCalledTimes(1)
    await w2.find('form textarea').setValue('Atendimento realizado.')
    await w2.find('form').trigger('submit')
    await flushPromises()
    expect(m.finalizar).toHaveBeenLastCalledWith(2, 'Atendimento realizado.')
  })

  it('tira o item da barra só no sucesso e não recarrega a agenda', async () => {
    await useAgendaLateral().carregar()
    const w = await montar(1)
    const listaAntes = m.carregarAgenda.mock.calls.length
    const linhaAntes = m.carregarLinhaDoTempo.mock.calls.length
    let confirmar!: (valor: ReturnType<typeof item>) => void
    m.finalizar.mockReturnValue(new Promise((resolve) => { confirmar = resolve }))
    const marcar = w.find('.ficha-rodape input[type=checkbox]')
    await marcar.setValue(true)
    expect(marcar.attributes('disabled')).toBeDefined()
    await marcar.trigger('change')
    expect(m.finalizar).toHaveBeenCalledTimes(1)
    expect(useAgendaLateral().itens.value.map((i) => i.id)).toContain(1)
    confirmar(item({ id: 1, status: 'EM_CONFERENCIA_SOCIA' }))
    await flushPromises()
    expect(useAgendaLateral().itens.value.map((i) => i.id)).toEqual([2])
    expect(w.text()).toContain('Item finalizado e enviado para conferência.')
    expect(m.carregarAgenda).toHaveBeenCalledTimes(listaAntes)
    expect(m.carregarLinhaDoTempo).toHaveBeenCalledTimes(linhaAntes)
  })

  it('preserva o resumo para tentar novamente se o envio falhar', async () => {
    m.finalizar.mockRejectedValueOnce(new Error('rede'))
    const w = await montar(2)
    await w.find('.ficha-rodape input[type=checkbox]').setValue(true)
    await w.find('form textarea').setValue('Resumo digitado')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.get('[role=alert]').text()).toContain('Não foi possível')
    expect((w.find('form textarea').element as HTMLTextAreaElement).value).toBe('Resumo digitado')
    expect(w.find('form button[type=submit]').attributes('disabled')).toBeUndefined()
  })

  it('anota no processo o que ja foi feito e mostra na linha do tempo', async () => {
    m.anotarNoProcesso.mockResolvedValue({
      agendamentoId: 1, processoId: 1, itens: [item({ id: 1 })],
      eventos: [{ tipo: 'NOTA', quando: '2026-11-12T12:00:00Z', titulo: 'Anotacao sobre o processo', detalhe: 'Protocolada a replica', autorId: 3, agendamentoId: 1 }],
    })
    const w = await montar(1)
    const form = w.find('form.form-nota')
    await form.find('textarea').setValue('Protocolada a replica')
    await form.trigger('submit')
    await flushPromises()
    expect(m.anotarNoProcesso).toHaveBeenCalledWith(1, 'Protocolada a replica')
    expect(w.find('.linha-tempo').text()).toContain('Protocolada a replica')
  })

  it('conclui o processo depois de confirmar e volta para a agenda', async () => {
    m.concluirProcesso.mockResolvedValue({})
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true))
    await useAgendaLateral().carregar()
    const w = await montar(1)
    await w.findAll('button').find((b) => b.text() === 'Concluir processo')!.trigger('click')
    await flushPromises()
    expect(m.concluirProcesso).toHaveBeenCalledWith(1)
    expect(w.text()).toContain('tarefas filtradas')
  })

  it('processo concluido mostra selo e so socia reabre', async () => {
    m.carregarProcessos.mockResolvedValue([
      { id: 1, numeroFormatado: '0000001-31.2025.8.07.0001', tribunal: 'TJDFT', clienteId: 1, clienteNome: 'Cliente Ficticio', advogadoId: 3, ativo: true, concluidoEm: '2026-11-12T12:00:00Z' },
    ])
    useAgendaLateral().processos.value = []
    await useAgendaLateral().carregar()
    const w = await montar(1, 'SOCIA')
    expect(w.text()).toContain('Concluído em')
    expect(w.findAll('button').some((b) => b.text() === 'Reabrir processo')).toBe(true)
    expect(w.findAll('button').some((b) => b.text() === 'Concluir processo')).toBe(false)
  })

  it('avisa para atualizar o cliente quando ha movimentacao nova e permite marcar', async () => {
    m.marcarClienteAtualizado.mockResolvedValue({})
    const { publicacoes } = useAgendaLateral()
    useAgendaLateral().processos.value = []
    await useAgendaLateral().carregar()
    publicacoes.value = [{ id: 7, processoId: 1, dataPublicacao: '2026-11-10', estado: 'CLASSIFICADA' } as never]
    const w = await montar(1)
    publicacoes.value = [{ id: 7, processoId: 1, dataPublicacao: '2026-11-10', estado: 'CLASSIFICADA' } as never]
    await flushPromises()
    expect(w.text()).toContain('Atualizar o cliente')
    await w.findAll('button').find((b) => b.text() === 'Marcar cliente atualizado')!.trigger('click')
    await flushPromises()
    expect(m.marcarClienteAtualizado).toHaveBeenCalledWith(1)
  })

  it('mostra a ficha do agendamento como no desenho: cliente, classe, prazos e sigla', async () => {
    m.carregarProcessos.mockResolvedValue([
      { id: 1, numeroFormatado: '0000001-31.2025.8.07.0001', tribunal: 'TJDFT', clienteId: 1, clienteNome: 'Cliente Ficticio', advogadoId: 3, ativo: true, classe: 'Reclamação', area: 'TRABALHISTA' },
    ])
    useAgendaLateral().processos.value = []
    await useAgendaLateral().carregar()
    const w = await montar(1)
    const ficha = w.find('.ficha').text()
    expect(ficha).toContain('Cliente Ficticio')
    expect(ficha).toContain('Reclamação')
    expect(ficha).toContain('Prazo fatal')
    expect(ficha).toContain('Prazo do escritório')
    expect(ficha).toContain('CON')
  })

  it('reagenda com data e motivo e recarrega', async () => {
    m.reagendar.mockResolvedValue({ item: item({ id: 1 }), avisos: [] })
    const w = await montar(1)
    const caixas = w.findAll('.ficha-rodape input[type=checkbox]')
    await caixas[1]!.setValue(true)
    const form = w.find('form.reagendar')
    await form.find('input[type=date]').setValue('2026-10-22')
    await form.find('input:not([type])').setValue('Aguardando documentos')
    await form.trigger('submit')
    await flushPromises()
    expect(m.reagendar).toHaveBeenCalledWith(1, { data: '2026-10-22', hora: null, motivo: 'Aguardando documentos' })
    expect(w.text()).toContain('Reagendado')
  })

  it('responsavel registra a providencia (o que deve ser feito)', async () => {
    m.definirProvidencia.mockResolvedValue(item({ id: 1, providencia: 'Juntar procuracao' }))
    const w = await montar(1)
    await w.find('.providencia textarea').setValue('Juntar procuracao')
    await w.findAll('.providencia button').find((b) => b.text() === 'Salvar providência')!.trigger('click')
    await flushPromises()
    expect(m.definirProvidencia).toHaveBeenCalledWith(1, 'Juntar procuracao')
  })

  it('quem nao e responsavel nem socia so le a providencia', async () => {
    m.carregarAgenda.mockResolvedValue([item({ id: 1, responsavelId: 99, providencia: 'Ligar ao cliente' })])
    m.carregarLinhaDoTempo.mockImplementation(async () => ({ agendamentoId: 1, processoId: 1, itens: [item({ id: 1, responsavelId: 99, providencia: 'Ligar ao cliente' })], eventos: [] }))
    await useAgendaLateral().carregar()
    const w = await montar(1)
    expect(w.find('.providencia textarea').exists()).toBe(false)
    expect(w.find('.providencia').text()).toContain('Ligar ao cliente')
  })

  it('etiqueta a tarefa pela ficha e mostra a publicacao de origem', async () => {
    m.etiquetarAgendamento.mockImplementation(async (id: number, ids: number[]) => item({ id, etiquetaIds: ids }))
    await useAgendaLateral().carregar()
    useAgendaLateral().publicacoes.value = [
      { id: 9, numeroProcesso: 'x', numeroFormatado: null, titularId: 3, dataPublicacao: '2026-11-10', tribunal: 'TJDFT', resumo: 'Intimação para réplica', fontes: [], somenteEmUmaFonte: false, estado: 'CLASSIFICADA', processoId: 1, sugerirCadastro: false, agendamentoId: 1, motivoDescarte: null, conteudo: null, metadados: { classe: null, orgao: '2ª Vara Cível', tipoComunicacao: null, link: null, partes: [] } },
    ] as never
    const w = await montar(1)
    expect(w.text()).toContain('2ª Vara Cível')
    expect(w.text()).toContain('Intimação para réplica')
    await w.findAll('button').find((b) => b.text().includes('Adicionar etiqueta'))!.trigger('click')
    await w.find('.etiquetas-escolha input[type=checkbox]').setValue(true)
    await w.findAll('button').find((b) => b.text() === 'Salvar etiquetas')!.trigger('click')
    await flushPromises()
    expect(m.etiquetarAgendamento).toHaveBeenCalledWith(1, [7])
    expect(w.find('.etiqueta').text()).toBe('Estratégico')
  })
})

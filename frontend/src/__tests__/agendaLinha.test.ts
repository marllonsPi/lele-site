import { describe, expect, it } from 'vitest'
import { agruparAgenda, diasEntre, faixaDe, iniciais, montarMarcos, movimentacaoPendente, rotuloRelativo } from '../utils/agendaLinha'
import { item } from './helpers'

const HOJE = '2026-11-13'

describe('agendaLinha', () => {
  it('separa vencidos, hoje, proximos 7 dias e adiante', () => {
    expect(faixaDe('2026-11-12', HOJE)).toBe('vencidos')
    expect(faixaDe('2026-11-13', HOJE)).toBe('hoje')
    expect(faixaDe('2026-11-20', HOJE)).toBe('proximos')
    expect(faixaDe('2026-11-21', HOJE)).toBe('adiante')
    expect(diasEntre('2026-02-28', '2026-03-01')).toBe(1)
    expect(rotuloRelativo('2026-11-14', HOJE)).toBe('amanhã')
    expect(rotuloRelativo('2026-11-10', HOJE)).toBe('há 3 dias')
  })

  it('agrupa e ordena por data, hora e urgencia', () => {
    const g = agruparAgenda(
      [
        item({ id: 1, data: '2026-11-13', hora: '15:00:00' }),
        item({ id: 2, data: '2026-11-13', hora: '09:00:00' }),
        item({ id: 3, data: '2026-11-01' }),
      ],
      HOJE,
    )
    expect(g.hoje.map((i) => i.id)).toEqual([2, 1])
    expect(g.vencidos.map((i) => i.id)).toEqual([3])
  })

  it('monta marcos de prazo, publicacao, evento e nota, do futuro ao passado', () => {
    const marcos = montarMarcos(
      [item({ id: 1, tipo: 'CON', prazoInterno: '2026-11-20', prazoFatal: '2026-11-25', status: 'PENDENTE' })],
      [{ id: 9, dataPublicacao: '2026-11-05', resumo: 'Intimada para contestar', tribunal: 'TJDFT', agendamentoId: null, processoId: 1 } as never],
      [{ tipo: 'NOTA', quando: '2026-11-12T15:00:00Z', titulo: 'Anotacao', detalhe: 'Reuni documentos', autorId: 3, agendamentoId: 1 }],
      HOJE,
    )
    expect(marcos.map((m) => m.rotulo)).toEqual(['Prazo fatal', 'Prazo interno', 'Anotação', 'Publicação'])
    expect(marcos[0]!.situacao).toBe('futuro')
  })

  it('prazo nao concluido e vencido fica vermelho; concluido fica feito', () => {
    const base = { tipo: 'CON' as const, prazoInterno: '2026-11-01', prazoFatal: '2026-11-05' }
    expect(montarMarcos([item({ ...base, status: 'PENDENTE' })], [], [], HOJE)[0]!.situacao).toBe('vencido')
    expect(montarMarcos([item({ ...base, status: 'CONFERIDO' })], [], [], HOJE)[0]!.situacao).toBe('feito')
  })

  it('movimentacao pendente: so publicacao mais nova que o aviso ao cliente e nao descartada', () => {
    const pub = (id: number, data: string, estado = 'CLASSIFICADA') => ({ id, processoId: 1, dataPublicacao: data, estado }) as never
    expect(movimentacaoPendente([pub(1, '2026-11-10')], 1, null)).toBe('2026-11-10')
    expect(movimentacaoPendente([pub(1, '2026-11-10')], 1, '2026-11-11T15:00:00Z')).toBeNull()
    expect(movimentacaoPendente([pub(1, '2026-11-12')], 1, '2026-11-11T15:00:00Z')).toBe('2026-11-12')
    expect(movimentacaoPendente([pub(1, '2026-11-12', 'DESCARTADA_COM_REGISTRO')], 1, null)).toBeNull()
    expect(movimentacaoPendente([pub(1, '2026-11-12')], 2, null)).toBeNull()
  })

  it('iniciais do responsavel ignoram ligacoes (LCM)', () => {
    expect(iniciais('Leticia Crispim Melo')).toBe('LCM')
    expect(iniciais('Maria da Silva Souza Lima')).toBe('MSS')
    expect(iniciais('Ana')).toBe('A')
  })
})

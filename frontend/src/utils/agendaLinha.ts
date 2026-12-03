import { ROTULO_TIPO, TIPOS_PRAZO, type EventoLinha, type ItemAgenda, type StatusAgendamento } from '../api/agenda'
import type { Publicacao } from '../api/publicacoes'

/** Situacao de um item da agenda em relacao a hoje (base do menu lateral). */
export type Faixa = 'vencidos' | 'hoje' | 'proximos' | 'adiante'

export const DIAS_PROXIMOS = 7

const CONCLUIDOS: StatusAgendamento[] = ['FINALIZADO', 'EM_CONFERENCIA_SUPERVISOR', 'EM_CONFERENCIA_SOCIA', 'CONFERIDO']
export const concluido = (s: StatusAgendamento) => CONCLUIDOS.includes(s)

/** Diferenca em dias inteiros entre duas datas ISO (aaaa-mm-dd), sem passar por fuso. */
export function diasEntre(deIso: string, ateIso: string): number {
  const t = (iso: string) => {
    const [a, m, d] = iso.substring(0, 10).split('-').map(Number)
    return Date.UTC(a!, m! - 1, d!)
  }
  return Math.round((t(ateIso) - t(deIso)) / 86_400_000)
}

export function faixaDe(data: string, hoje: string): Faixa {
  const d = diasEntre(hoje, data)
  if (d < 0) {
    return 'vencidos'
  }
  if (d === 0) {
    return 'hoje'
  }
  return d <= DIAS_PROXIMOS ? 'proximos' : 'adiante'
}

export function rotuloRelativo(data: string, hoje: string): string {
  const d = diasEntre(hoje, data)
  if (d === 0) {
    return 'hoje'
  }
  if (d === 1) {
    return 'amanhã'
  }
  if (d === -1) {
    return 'ontem'
  }
  return d < 0 ? `há ${-d} dias` : `em ${d} dias`
}

const porData = (a: ItemAgenda, b: ItemAgenda) =>
  a.data.localeCompare(b.data) ||
  (a.hora ?? '99').localeCompare(b.hora ?? '99') ||
  Number(b.urgente) - Number(a.urgente) ||
  a.id - b.id

export function agruparAgenda(itens: ItemAgenda[], hoje: string): Record<Faixa, ItemAgenda[]> {
  const grupos: Record<Faixa, ItemAgenda[]> = { vencidos: [], hoje: [], proximos: [], adiante: [] }
  for (const i of [...itens].sort(porData)) {
    grupos[faixaDe(i.data, hoje)].push(i)
  }
  return grupos
}

export type SituacaoMarco = 'futuro' | 'hoje' | 'vencido' | 'feito' | 'registro'

/** Grupo do marco na tramitacao (filtro da linha do tempo). */
export type CategoriaMarco = 'publicacao' | 'prazo' | 'conferencia' | 'nota'

export interface Marco {
  chave: string
  categoria?: CategoriaMarco
  data: string
  hora: string | null
  situacao: SituacaoMarco
  /** Rotulo curto do que aconteceu ou acontecera: Publicacao, Prazo fatal, Audiencia... */
  rotulo: string
  titulo: string
  detalhe: string | null
  autorId: number | null
  agendamentoId: number | null
}

function situacaoPrevista(data: string, hoje: string, feito: boolean): SituacaoMarco {
  if (feito) {
    return 'feito'
  }
  const d = diasEntre(hoje, data)
  return d < 0 ? 'vencido' : d === 0 ? 'hoje' : 'futuro'
}

/** Data e hora locais (aaaa-mm-dd, hh:mm) de um instante vindo da API. */
export function dataHoraLocal(instante: string): { data: string; hora: string } {
  const d = new Date(instante)
  const p = (n: number) => String(n).padStart(2, '0')
  return { data: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, hora: `${p(d.getHours())}:${p(d.getMinutes())}` }
}

const ROTULO_EVENTO: Record<EventoLinha['tipo'], string> = {
  LANCADO: 'Lançamento',
  PRAZO_CONFERIDO: 'Conferência do prazo',
  FINALIZADO: 'Finalizado',
  CONFERIDO: 'Conferido',
  DEVOLVIDO: 'Devolvido',
  OBSERVACAO: 'Observação',
  ANEXO: 'Anexo',
  NOTA: 'Anotação',
}

const CATEGORIA_EVENTO: Record<EventoLinha['tipo'], CategoriaMarco> = {
  LANCADO: 'conferencia',
  PRAZO_CONFERIDO: 'conferencia',
  FINALIZADO: 'conferencia',
  CONFERIDO: 'conferencia',
  DEVOLVIDO: 'conferencia',
  OBSERVACAO: 'nota',
  ANEXO: 'nota',
  NOTA: 'nota',
}

/** Um dia da tramitacao: cada cadeia junta o que aconteceu com a mesma tarefa naquele dia (publicacao -> lancar -> validar). */
export interface DiaTramitacao {
  data: string
  cadeias: { chave: string; cabeca: Marco; filhos: Marco[] }[]
}

const PESO_CATEGORIA: Record<CategoriaMarco, number> = { publicacao: 0, prazo: 1, conferencia: 2, nota: 3 }

/**
 * Agrupa os marcos por dia (mais recente primeiro) e, no dia, por tarefa: a cabeca e o fato principal (publicacao,
 * prazo ou compromisso) e os filhos sao os passos seguintes (lancamento, conferencia, finalizacao, observacoes).
 */
export function agruparTramitacao(marcos: Marco[]): DiaTramitacao[] {
  const dias: DiaTramitacao[] = []
  for (const m of marcos) {
    let dia = dias.find((d) => d.data === m.data)
    if (!dia) {
      dia = { data: m.data, cadeias: [] }
      dias.push(dia)
    }
    const chave = m.agendamentoId != null ? `ag-${m.agendamentoId}` : m.chave
    const cadeia = dia.cadeias.find((c) => c.chave === chave)
    if (!cadeia) {
      dia.cadeias.push({ chave, cabeca: m, filhos: [] })
      continue
    }
    const peso = (x: Marco) => PESO_CATEGORIA[x.categoria ?? 'nota']
    const antes = (a: Marco, b: Marco) => peso(a) < peso(b) || (peso(a) === peso(b) && (a.hora ?? '') < (b.hora ?? ''))
    if (antes(m, cadeia.cabeca)) {
      cadeia.filhos.unshift(cadeia.cabeca)
      cadeia.cabeca = m
    } else {
      cadeia.filhos.push(m)
    }
  }
  dias.sort((a, b) => b.data.localeCompare(a.data))
  // dentro da cadeia, os passos vem na ordem em que aconteceram (lancar -> conferir -> finalizar)
  for (const d of dias) for (const c of d.cadeias) c.filhos.sort((a, b) => (a.hora ?? '').localeCompare(b.hora ?? ''))
  return dias
}

/**
 * Junta tudo do processo numa linha do tempo unica, do mais distante no futuro ao mais antigo:
 * marcos previstos (prazo interno/fatal, audiencia, atendimento), publicacoes e fatos ja registrados.
 */
export function montarMarcos(itens: ItemAgenda[], publicacoes: Publicacao[], eventos: EventoLinha[], hoje: string): Marco[] {
  const marcos: Marco[] = []
  for (const i of itens) {
    const nome = i.descricao || ROTULO_TIPO[i.tipo]
    const feito = concluido(i.status)
    if (TIPOS_PRAZO.includes(i.tipo)) {
      if (i.prazoFatal) {
        marcos.push({
          chave: `fatal-${i.id}`, data: i.prazoFatal, hora: null, situacao: situacaoPrevista(i.prazoFatal, hoje, feito),
          categoria: 'prazo', rotulo: 'Prazo fatal', titulo: nome, detalhe: ROTULO_TIPO[i.tipo], autorId: i.responsavelId, agendamentoId: i.id,
        })
      }
      if (i.prazoInterno) {
        marcos.push({
          chave: `interno-${i.id}`, data: i.prazoInterno, hora: null, situacao: situacaoPrevista(i.prazoInterno, hoje, feito),
          categoria: 'prazo', rotulo: 'Prazo interno', titulo: nome, detalhe: 'Data de trabalho do escritório', autorId: i.responsavelId, agendamentoId: i.id,
        })
      }
    } else {
      const local = [i.modalidade ? i.modalidade.toLowerCase() : '', i.localOuLink ?? ''].filter(Boolean).join(' · ')
      marcos.push({
        chave: `comp-${i.id}`, data: i.data, hora: i.hora ? i.hora.substring(0, 5) : null,
        situacao: situacaoPrevista(i.data, hoje, feito), categoria: 'prazo', rotulo: ROTULO_TIPO[i.tipo], titulo: nome,
        detalhe: local || null, autorId: i.responsavelId, agendamentoId: i.id,
      })
    }
  }
  for (const p of publicacoes) {
    marcos.push({
      chave: `pub-${p.id}`, data: p.dataPublicacao, hora: null, situacao: 'registro', categoria: 'publicacao', rotulo: 'Publicação',
      titulo: p.resumo || 'Publicação no diário', detalhe: p.tribunal, autorId: null, agendamentoId: p.agendamentoId,
    })
  }
  eventos.forEach((e, n) => {
    const { data, hora } = dataHoraLocal(e.quando)
    marcos.push({
      chave: `ev-${n}-${e.agendamentoId}`, data, hora, situacao: 'registro', categoria: CATEGORIA_EVENTO[e.tipo], rotulo: ROTULO_EVENTO[e.tipo],
      titulo: e.titulo, detalhe: e.detalhe, autorId: e.autorId, agendamentoId: e.agendamentoId,
    })
  })
  return marcos.sort((a, b) => b.data.localeCompare(a.data) || (b.hora ?? '').localeCompare(a.hora ?? ''))
}

/**
 * Movimentacao ainda nao comunicada ao cliente: ha publicacao do processo (nao descartada) mais nova que a ultima
 * marcacao de "cliente atualizado". Devolve a data da movimentacao mais recente ou null.
 */
export function movimentacaoPendente(publicacoes: Publicacao[], processoId: number, clienteAtualizadoEm: string | null | undefined): string | null {
  const limite = clienteAtualizadoEm ? dataHoraLocal(clienteAtualizadoEm).data : null
  const datas = publicacoes
    .filter((p) => p.processoId === processoId && p.estado !== 'DESCARTADA_COM_REGISTRO')
    .map((p) => p.dataPublicacao.substring(0, 10))
    .filter((d) => limite === null || d >= limite)
  return datas.length ? datas.sort().at(-1)! : null
}

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** "sex 14/11": dia da semana e data, sem passar por fuso. */
export function rotuloDia(iso: string): string {
  const [a, m, d] = iso.substring(0, 10).split('-').map(Number)
  const dia = DIAS_SEMANA[new Date(Date.UTC(a!, m! - 1, d!)).getUTCDay()]
  return `${dia} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/** Itens agrupados por dia (a ordem de entrada ja vem por data), para a barra da semana. */
export function agruparPorDia(itens: ItemAgenda[]): { data: string; itens: ItemAgenda[] }[] {
  const dias: { data: string; itens: ItemAgenda[] }[] = []
  for (const i of itens) {
    const ultimo = dias.at(-1)
    if (ultimo && ultimo.data === i.data) {
      ultimo.itens.push(i)
    } else {
      dias.push({ data: i.data, itens: [i] })
    }
  }
  return dias
}

const LIGACOES = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

/** "Leticia Crispim Melo" -> "LCM" (ate 3 letras, ignorando de/da/do/e). */
export function iniciais(nomeCompleto: string): string {
  return nomeCompleto
    .split(/\s+/)
    .filter((p) => p && !LIGACOES.has(p.toLowerCase()))
    .slice(0, 3)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

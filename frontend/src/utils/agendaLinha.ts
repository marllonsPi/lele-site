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

export interface Marco {
  chave: string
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
          rotulo: 'Prazo fatal', titulo: nome, detalhe: ROTULO_TIPO[i.tipo], autorId: i.responsavelId, agendamentoId: i.id,
        })
      }
      if (i.prazoInterno) {
        marcos.push({
          chave: `interno-${i.id}`, data: i.prazoInterno, hora: null, situacao: situacaoPrevista(i.prazoInterno, hoje, feito),
          rotulo: 'Prazo interno', titulo: nome, detalhe: 'Data de trabalho do escritório', autorId: i.responsavelId, agendamentoId: i.id,
        })
      }
    } else {
      const local = [i.modalidade ? i.modalidade.toLowerCase() : '', i.localOuLink ?? ''].filter(Boolean).join(' · ')
      marcos.push({
        chave: `comp-${i.id}`, data: i.data, hora: i.hora ? i.hora.substring(0, 5) : null,
        situacao: situacaoPrevista(i.data, hoje, feito), rotulo: ROTULO_TIPO[i.tipo], titulo: nome,
        detalhe: local || null, autorId: i.responsavelId, agendamentoId: i.id,
      })
    }
  }
  for (const p of publicacoes) {
    marcos.push({
      chave: `pub-${p.id}`, data: p.dataPublicacao, hora: null, situacao: 'registro', rotulo: 'Publicação',
      titulo: p.resumo || 'Publicação no diário', detalhe: p.tribunal, autorId: null, agendamentoId: p.agendamentoId,
    })
  }
  eventos.forEach((e, n) => {
    const { data, hora } = dataHoraLocal(e.quando)
    marcos.push({
      chave: `ev-${n}-${e.agendamentoId}`, data, hora, situacao: 'registro', rotulo: ROTULO_EVENTO[e.tipo],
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

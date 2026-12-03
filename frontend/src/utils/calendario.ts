/** Contas de calendario sobre datas ISO (aaaa-mm-dd), sem passar por fuso. */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function partes(iso: string): [number, number, number] {
  const [a, m, d] = iso.substring(0, 10).split('-').map(Number)
  return [a!, m!, d!]
}

function iso(utc: number): string {
  return new Date(utc).toISOString().substring(0, 10)
}

export function somarDias(data: string, dias: number): string {
  const [a, m, d] = partes(data)
  return iso(Date.UTC(a, m - 1, d + dias))
}

/** 0 = domingo ... 6 = sabado. */
export function diaDaSemana(data: string): number {
  const [a, m, d] = partes(data)
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay()
}

/** Domingo da semana da data. */
export function inicioDaSemana(data: string): string {
  return somarDias(data, -diaDaSemana(data))
}

export function inicioDoMes(data: string): string {
  return data.substring(0, 8) + '01'
}

export function fimDoMes(data: string): string {
  const [a, m] = partes(data)
  return iso(Date.UTC(a, m, 0))
}

/** Soma meses mantendo o dia 1 (navegacao do calendario). */
export function somarMeses(data: string, meses: number): string {
  const [a, m] = partes(data)
  return iso(Date.UTC(a, m - 1 + meses, 1))
}

/** Grade do mes: semanas completas (domingo a sabado) que cobrem o mes inteiro. */
export function gradeDoMes(data: string): string[][] {
  const inicio = inicioDaSemana(inicioDoMes(data))
  const fim = fimDoMes(data)
  const semanas: string[][] = []
  for (let dia = inicio; dia <= fim; dia = somarDias(dia, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, n) => somarDias(dia, n)))
  }
  return semanas
}

export function diasDaSemana(data: string): string[] {
  const inicio = inicioDaSemana(data)
  return Array.from({ length: 7 }, (_, n) => somarDias(inicio, n))
}

export function nomeDoMes(data: string): string {
  const [a, m] = partes(data)
  return `${MESES[m - 1]} de ${a}`
}

/** "16 a 22 de novembro" ou "29/11 a 05/12". */
export function rotuloSemana(data: string): string {
  const dias = diasDaSemana(data)
  const [, m1, d1] = partes(dias[0]!)
  const [, m2, d2] = partes(dias[6]!)
  const p = (n: number) => String(n).padStart(2, '0')
  return m1 === m2 ? `${d1} a ${d2} de ${MESES[m1 - 1]}` : `${p(d1)}/${p(m1)} a ${p(d2)}/${p(m2)}`
}

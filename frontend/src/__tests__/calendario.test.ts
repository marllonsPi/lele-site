import { describe, expect, it } from 'vitest'
import { diasDaSemana, fimDoMes, gradeDoMes, inicioDaSemana, nomeDoMes, rotuloSemana, somarDias, somarMeses } from '../utils/calendario'

describe('calendario', () => {
  it('soma dias e meses atravessando o ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28')
    expect(somarMeses('2026-12-15', 1)).toBe('2027-01-01')
    expect(somarMeses('2026-01-31', -1)).toBe('2025-12-01')
    expect(fimDoMes('2028-02-10')).toBe('2028-02-29')
  })

  it('semana comeca no domingo e a grade cobre o mes inteiro', () => {
    expect(inicioDaSemana('2026-12-03')).toBe('2026-11-29')
    expect(diasDaSemana('2026-12-03')).toHaveLength(7)
    const grade = gradeDoMes('2026-12-03')
    expect(grade[0]![0]).toBe('2026-11-29')
    expect(grade.at(-1)!.at(-1)! >= '2026-12-31').toBe(true)
    expect(grade.every((s) => s.length === 7)).toBe(true)
  })

  it('rotulos em portugues', () => {
    expect(nomeDoMes('2026-12-03')).toBe('dezembro de 2026')
    expect(rotuloSemana('2026-12-09')).toBe('6 a 12 de dezembro')
    expect(rotuloSemana('2026-12-01')).toBe('29/11 a 05/12')
  })
})

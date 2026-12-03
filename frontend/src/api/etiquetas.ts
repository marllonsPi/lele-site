import { api } from './http'
import type { ProcessoResumo } from './agenda'

/** Marcador que as socias cadastram (ex.: Estrategico, Sensivel) e que marca processos e tarefas. */
export interface Etiqueta {
  id: number
  nome: string
  cor: string
  ativo: boolean
}

export interface DadosEtiqueta {
  nome: string
  cor: string
  ativo?: boolean
}

export const listarEtiquetas = () => api<Etiqueta[]>('GET', '/api/etiquetas')
export const criarEtiqueta = (d: DadosEtiqueta) => api<Etiqueta>('POST', '/api/etiquetas', { json: d })
export const atualizarEtiqueta = (id: number, d: DadosEtiqueta) => api<Etiqueta>('PUT', `/api/etiquetas/${id}`, { json: d })
export const etiquetarProcesso = (id: number, etiquetaIds: number[]) =>
  api<ProcessoResumo>('PUT', `/api/processos/${id}/etiquetas`, { json: { etiquetaIds } })

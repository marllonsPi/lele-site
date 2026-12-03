import type { Eu } from '../api/sessao'
import { itensPara } from '../router/navegacao'

export interface Passo {
  id: string
  titulo: string
  texto: string
  /** Tela em que o passo acontece (o tour navega sozinho). */
  rota?: string
  /** Seletor do elemento destacado; sem ele (ou se sumiu), o cartao aparece no centro. */
  alvo?: string
  /** O alvo fica no menu lateral (no celular o menu precisa estar aberto). */
  noMenu?: boolean
  perfis?: string[]
  mestre?: boolean
}

export const alvoMenu = (rota: string) => `[data-tour="menu${rota === '/' ? '-inicio' : rota}"]`

/** Roteiro completo; `passosPara` tira o que o perfil nao enxerga. */
export const PASSOS: Passo[] = [
  {
    id: 'boas-vindas',
    titulo: 'Bem-vinda ao sistema do escritório',
    texto: 'Em poucos passos você conhece onde ficam as coisas. Dá para sair a qualquer momento (Esc) e refazer o tour depois em Ajuda e tour. Use as setas do teclado ou os botões.',
  },
  {
    id: 'menu',
    titulo: 'O menu lateral',
    texto: 'Tudo fica no menu, organizado por assunto: Dia a dia, Cadastros, Gestão, Administração e Conta. Você só vê o que o seu perfil pode usar. Se algo não aparece, é por permissão.',
    alvo: '#menu-principal',
    noMenu: true,
  },
  {
    id: 'inicio',
    titulo: 'Início: o seu dia',
    texto: 'Aqui está o resumo de hoje: o que está em atraso, o que vence hoje e amanhã, seus compromissos dos próximos dias e o que merece atenção primeiro.',
    rota: '/',
    alvo: alvoMenu('/'),
    noMenu: true,
  },
  {
    id: 'cores',
    titulo: 'Cores e siglas da agenda',
    texto: 'Vermelho é vencido, amarelo vence hoje e verde vence amanhã. As siglas dizem o tipo: CTR controladoria, INI inicial, CON contestação, MAN manifestação, AUD audiência, REC recurso e ATD atendimento. O ícone de alerta marca o urgente.',
    rota: '/agenda',
    alvo: alvoMenu('/agenda'),
    noMenu: true,
  },
  {
    id: 'tarefas',
    titulo: 'Tarefas: lista, calendário e filtros',
    texto: 'Em Agenda você vê suas tarefas do período em lista ou no calendário do mês e da semana, filtra por tipo, situação e etiqueta e abre a ficha com um clique. As sócias também veem a equipe, fazem alteração em massa e cadastram etiquetas.',
    rota: '/agenda',
    alvo: alvoMenu('/agenda'),
    noMenu: true,
  },
  {
    id: 'prazos',
    titulo: 'Prazos e dupla conferência',
    texto: 'Todo prazo pertence a um processo e tem início, prazo interno (3 dias úteis antes) e prazo fatal. Quem lança não é quem confere: outra pessoa valida a contagem antes de ficar tudo certo.',
    rota: '/prazos',
    alvo: alvoMenu('/prazos'),
    noMenu: true,
  },
  {
    id: 'conferencia',
    titulo: 'Conferência',
    texto: 'Aqui você confirma ou devolve (com motivo) o que outra pessoa lançou ou finalizou. É a segunda chave de segurança do escritório.',
    rota: '/conferencia',
    alvo: alvoMenu('/conferencia'),
    noMenu: true,
    perfis: ['SOCIA', 'ADVOGADO'],
  },
  {
    id: 'publicacoes',
    titulo: 'Publicações: a fila "A classificar"',
    texto: 'Tudo o que o sistema captura nos diários e e-mails cai aqui. A sócia classifica (o sistema já sugere tipo, prazo e datas) ou descarta com motivo. Nada some sem registro.',
    rota: '/publicacoes',
    alvo: alvoMenu('/publicacoes'),
    noMenu: true,
  },
  {
    id: 'clientes-processos',
    titulo: 'Clientes e processos',
    texto: 'Primeiro o cliente (com pelo menos uma área de atuação), depois o processo, com número CNJ, advogado responsável e partes. Cadastros sem área aparecem como "incompletos".',
    rota: '/clientes',
    alvo: alvoMenu('/clientes'),
    noMenu: true,
  },
  {
    id: 'atendimento',
    titulo: 'Atendimento e honorários',
    texto: 'Registre o atendimento e use o quadro de sugestão: mínimo da OAB, valor do escritório, êxito e parcelamento. A proposta vira minuta de contrato e, assinada, lança as parcelas no financeiro.',
    rota: '/atendimento',
    alvo: alvoMenu('/atendimento'),
    noMenu: true,
    perfis: ['SOCIA', 'ADVOGADO'],
  },
  {
    id: 'painel',
    titulo: 'Painel das sócias',
    texto: 'Visão de gestão: carga de trabalho por pessoa, atrasos, audiências próximas e o painel financeiro (recebido, em aberto, vencidas e receita por área).',
    rota: '/painel',
    alvo: alvoMenu('/painel'),
    noMenu: true,
    perfis: ['SOCIA'],
  },
  {
    id: 'gestao',
    titulo: 'Financeiro, honorários, captura e Drive',
    texto: 'No grupo Gestão as sócias controlam contratos e parcelas, as tabelas de honorários, a captura de publicações, os comentários do site e o Drive do escritório.',
    rota: '/financeiro',
    alvo: alvoMenu('/financeiro'),
    noMenu: true,
    perfis: ['SOCIA'],
  },
  {
    id: 'relatorios',
    titulo: 'Relatórios',
    texto: 'Relatórios internos para o dia a dia e relatórios ao cliente em linguagem simples: o sistema faz o rascunho, um advogado revisa e aprova, e só então sai o PDF com timbre.',
    rota: '/relatorios',
    alvo: alvoMenu('/relatorios'),
    noMenu: true,
  },
  {
    id: 'assistente',
    titulo: 'O assistente ✦',
    texto: 'Este botão (ou Ctrl+K) abre o assistente. Pergunte "como lanço um prazo?", peça "ir para clientes" ou "capturar publicações". Ele explica o sistema, abre telas, avisa o que está pendente e sempre pede confirmação antes de uma ação com efeito.',
    alvo: '[data-tour="assistente"]',
    noMenu: true,
  },
  {
    id: 'conta',
    titulo: 'Minha conta e segurança',
    texto: 'Em Minha conta você ajusta contato, e-mail de alertas e segurança (senha e verificação em duas etapas). Ative a verificação em duas etapas: ela protege dados sigilosos de clientes.',
    rota: '/seguranca',
    alvo: alvoMenu('/seguranca'),
    noMenu: true,
  },
  {
    id: 'fim',
    titulo: 'Pronto! Onde tirar dúvidas',
    texto: 'Em Ajuda e tour ficam os guias por tarefa, o significado das cores e este tour. E o assistente responde a qualquer momento. Bom trabalho!',
    rota: '/ajuda',
    alvo: alvoMenu('/ajuda'),
    noMenu: true,
  },
]

export function passosPara(eu: Eu): Passo[] {
  const rotas = new Set(itensPara(eu.perfil, eu.mestre === true).map((i) => i.rota))
  return PASSOS.filter((p) => (!p.perfis || p.perfis.includes(eu.perfil)) && (!p.mestre || eu.mestre === true) && (!p.rota || rotas.has(p.rota)))
}

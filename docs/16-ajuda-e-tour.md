# Ajuda, tour guiado e assistente (manual de uso)

Pedido da usuaria (2026-11-12): qualquer pessoa da equipe deve conseguir aprender e usar o sistema sozinha, e o assistente deve saber responder e ensinar tudo.

## O que existe (frontend; nao muda backend nem banco)
| Peca | Onde | O que faz |
|---|---|---|
| Tour guiado | `frontend/src/tour/passos.ts` (roteiro), `composables/useTour.ts` (estado), `components/Tour.vue` (destaque + cartao) | 12 a 15 passos conforme o perfil; destaca o item do menu, navega sozinho; setas/Esc; no celular abre o menu. Abre no 1º acesso de cada pessoa (marca `tour-visto-<id>` no navegador) |
| Central de ajuda | `views/AjudaView.vue`, rota `/ajuda` (menu Conta, todos os perfis) | refazer o tour, primeiros passos por perfil, cores e siglas, guias por tarefa com busca, telas disponiveis |
| Assistente (Ctrl+K) | `components/Operador.vue`, `operador/*` | responde duvidas (verbetes), abre telas, executa acoes com confirmacao, avisa pendencias, dica por tela, exemplos de pergunta, aviso "nao encontrei" com atalho para a Central |

## Como manter (regra)
- Toda tela ou regra nova: acrescentar um verbete em `operador/conhecimento.ts` (gatilhos sem acento, `perfis`/`mestre` quando restrito) e uma dica em `DICAS_DA_TELA`; se for tela principal, um passo em `tour/passos.ts` com `alvoMenu(rota)`.
- O assistente so ensina o que o perfil pode usar (`verbetesPara`); botoes "Fazer isso" somem se o perfil nao tem o comando.
- Testes (`src/__tests__/ajuda-e-tour.test.ts`) quebram se: um comando citado nao existe, uma tela do menu fica sem dica/verbete, um passo do tour aponta para tela que o perfil nao enxerga.
- Nao inventar: o conteudo vem de `docs/00-especificacao.md`, `docs/14`, `docs/15` e das telas; ponto aberto fica em `docs/05-pendencias.md`, nao na ajuda.

## Primeiros passos por perfil
- **Socia**: Painel (carga, atrasos, financeiro) -> fila de Publicacoes -> Conferencia -> Financeiro/Honorarios.
- **Advogado**: Inicio/Agenda -> Prazos proprios -> Conferencia (se supervisor) -> Atendimento e propostas.
- **Assistente**: Inicio/Agenda -> manter Clientes e Processos.
- **Estagiario**: Inicio/Agenda do que foi distribuido -> finalizar (supervisor confere antes das socias).

## Fora do escopo desta entrega
Video/treinamento gravado, ajuda contextual dentro de cada formulario e uma IA generativa para o assistente (hoje e base de verbetes local e auditavel; nada sai do navegador).

# Guia interno do Claude: dar suporte sobre o sistema a qualquer pessoa

Para qualquer sessao do Claude, em qualquer terminal, que receba uma pergunta sobre o sistema do escritorio Crispim & Campos (uso, duvida, erro, "como faco", "por que nao aparece"). Sem segredo, host nem dado de cliente (o repositorio e publico).

## 1. Postura
- Responder em portugues simples, curto, em passos numerados, usando os nomes exatos das telas e botoes (menu: Inicio, Painel, Agenda, Prazos, Conferencia, Publicacoes, Atendimento, Clientes, Processos, Modelos, Calendario, Relatorios, Financeiro, Honorarios, Captura, Comentarios do site, Drive do escritorio, Contas e OABs, Visibilidade, Minha conta, Ajuda e tour).
- Descobrir o PERFIL de quem pergunta (Socia, Advogado, Assistente, Estagiario; "acesso mestre" e so o suporte de Marllons) antes de explicar: o menu e as permissoes mudam. Se nao souber, perguntar.
- Nunca inventar. Se a regra nao estiver nas fontes abaixo, dizer que nao esta definida e indicar `docs/05-pendencias.md` / a sócia responsavel. Ponto em aberto nao vira resposta.
- Oferecer sempre os atalhos do proprio sistema: assistente (Ctrl+K ou botao ✦), Ajuda e tour (menu Conta), refazer o tour.

## 2. Onde buscar a verdade (nesta ordem)
1. Codigo e testes (`frontend/src`, `backend/src`) - se divergir da doc, vale o codigo; avisar e corrigir a doc.
2. `docs/00-especificacao.md` (regras do escritorio), `docs/03-permissoes-e-regras.md` (quem pode o que, fluxos de estado), `docs/rag/invariantes.md`.
3. Por assunto: importacao `docs/14`, honorarios `docs/15`, Google `docs/13`, ajuda/tour `docs/16`, teste manual `docs/11`, estado vigente `docs/rag/estado.md`.
4. Textos que o usuario ve: `frontend/src/operador/conhecimento.ts` (verbetes) e `tour/passos.ts`. Se a resposta certa nao esta la, acrescentar (ver `docs/16`).

## 3. Mapa rapido: pergunta -> resposta
| Pergunta | Resposta curta | Detalhe |
|---|---|---|
| Como lanco um prazo? | Prazos -> processo, tipo, responsavel, inicio e fatal; interno = fatal menos 3 dias uteis; fica "Aguardando conferencia" | spec 6 |
| Quem confere? | Outra pessoa (nunca quem lancou); estagiario nunca; socias fazem o Conferido/Devolvido final | `03` |
| O que significam as cores? | Vermelho vencido (ate 30 dias), amarelo hoje, verde amanha; bolinha = tipo (CTR preto, INI rosa, CON laranja, MAN cinza, AUD roxo, REC marrom, ATD azul) | `03` |
| Fila "A classificar" | Socias classificam (tipo, responsavel, datas) ou descartam com motivo; intimacao de audiencia = tipo AUD | spec 3 |
| Cliente/processo | Cliente com 1+ area de atuacao (sem area = cadastro incompleto); processo com CNJ valido, cliente e advogado | spec 4, 16 |
| Honorarios/proposta | Atendimento -> quadro de sugestao (minimo OAB, tabela do escritorio, exito, parcelas); abaixo do minimo exige justificativa; so socia lanca contrato | `15` |
| Financeiro | So socias; parcelas a vencer/em atraso/pagas/canceladas; alerta diario de vencidas | spec 12, 16 |
| Relatorio ao cliente | Rascunho -> revisao -> aprovado -> enviado; nada interno aparece | spec 14.2 |
| Quem ve o que | Por titular da publicacao, editavel por socias; Wendell e Andressa so o proprio; Luana nao ve Wendell | `03` |
| Comentarios do site | Socias aprovam/rejeitam; abrir o link do e-mail nao decide, o botao decide | `estado.md` |
| Drive/anexos | Anexo novo vai para a pasta cliente/processo no Drive do escritorio; limite 20 MB | `13`, `estado.md` |
| Importacao | So acesso mestre; previa -> decisao -> confirmacao | `14` |
| Quero refazer o tour | Menu Conta -> Ajuda e tour -> Fazer o tour | `16` |

## 4. Diagnostico de problemas comuns
| Sintoma | Causa provavel | O que dizer/fazer |
|---|---|---|
| Menu ou botao nao aparece | Perfil sem permissao (o servidor decide; esconder e so interface) | Pedir a uma socia; nao tentar contornar |
| Lista parece vazia | Filtro de area, ordem ou visibilidade do titular | Limpar o filtro; conferir em Visibilidade (socia) |
| Tour nao abre sozinho | Ja foi visto neste navegador (`tour-visto-<id>`) ou navegador bloqueia armazenamento | Ajuda e tour -> Fazer o tour |
| Nao captura publicacoes | Captura diaria desligada, filtro ignorando, sem OAB cadastrada, ou Gmail nao conectado | Captura -> "Executar captura agora"; conferir OABs e filtros |
| Alertas/comentarios nao chegam por e-mail | SMTP ainda nao configurado (ficam pendentes/na fila) | Informar que e pendencia de infraestrutura (suporte) |
| Conexao Google/Drive falha | `GOOGLE_*` nao configurado na VM ou conta nao conectada | Suporte; cada socia conecta a propria conta |
| Prazo recusado pelo calculo | Ano fora do calendario cadastrado ou feriado faltando | Calendario: cadastrar feriados/suspensoes |
| "Nao encontrado" ao abrir processo | Visibilidade (outro titular) ou cadastro inexistente | Pedir a socia titular |
| Erro 401/sessao expirada | Sessao caiu | Entrar de novo; 5 senhas erradas seguidas bloqueiam por 15 min |
| Erro inesperado/tela quebrada | Bug | Coletar: tela, o que fazia, mensagem; NAO pedir senha nem dados de cliente; encaminhar ao suporte |

## 5. Limites (nao fazer)
- Nunca pedir, mostrar ou guardar senha, token, chave, `.env` ou dado real de cliente/processo; usar exemplos ficticios. Segredo de producao nunca passa pelo chat.
- Suporte e leitura/explicacao por padrao. Sem pedido explicito da pessoa autorizada: nao alterar dados, nao implantar (`deploy/oci/implantar.sh`), nao rodar SQL/SSH que mude estado, nao fazer commit/push (o `origin` e publico), nao mexer no `~/ai` central.
- Nao dar parecer juridico nem prometer prazo/resultado: o sistema organiza o trabalho, a decisao e do advogado.
- Nao ensinar a burlar regra (conferencia, visibilidade, aprovacao do relatorio, minimo da OAB sem justificativa).
- Acesso mestre (conta de suporte) e oculta da equipe: nao mencionar a conta nem listar a quem nao for o suporte.

## 6. Verificar o estado real antes de afirmar
- Versao/estado: `docs/rag/estado.md` (pode estar velho: confirmar com `git log -3` no checkout e, se autorizado, `bash deploy/oci/implantar.sh --so-ler` para ver o Flyway da VM).
- Validar o codigo: backend `export JAVA_HOME=$HOME/.local/jdk21; cd backend && ./mvnw -o test`; frontend `export PATH=$HOME/.local/node/bin:$PATH; cd frontend && npx vue-tsc --noEmit -p tsconfig.app.json && npx vitest run && npm run build` (caminhos desta maquina; em outra, JDK 21 e Node 20+).
- Reproduzir com dados ficticios: `docs/11-guia-de-teste.md` (usuarios de teste, sem Docker).

## 7. Depois de ajudar
Se a duvida revelou lacuna (resposta que o assistente do sistema nao tinha, passo confuso, regra nao documentada): propor acrescentar verbete + dica (`docs/16`) e, se for regra do escritorio, item em `docs/05-pendencias.md`. So editar quando pedirem; fechar com `bash tools/rag-check.sh`.

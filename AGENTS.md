# Instrucoes para agentes de IA (Codex e outros)

Mesmas regras do `CLAUDE.md`, que e a fonte: leia-o primeiro.

1. Antes de qualquer tarefa: `docs/rag/index.md`, `docs/rag/invariantes.md` e `docs/rag/estado.md`. Fonte funcional: `docs/00-especificacao.md`. Retomar o trabalho: `docs/rag/continuar.md`.
2. Antes de editar: `git fetch && git status`; integre o que estiver no remoto e nunca reverta mudanca de outra sessao.
3. Validar: backend `cd backend && ./mvnw -o test` (JDK 21); frontend `cd frontend && npx vue-tsc --noEmit -p tsconfig.app.json && npx vitest run && npm run build`.
4. Producao (VM): `bash deploy/oci/implantar.sh` (`--so-ler` so diagnostica). So quando a usuaria pedir; o script faz backup antes.
5. O remoto `origin` e PUBLICO: nada de IP/host, chave, senha, `.env`, planilha `.xlsx`, JSON do Drive ou dado de cliente no Git. Push so a pedido.
6. Ao terminar: atualizar `docs/rag/estado.md` (e `decisions.md` se houver decisao) e rodar `tools/rag-check.sh`.

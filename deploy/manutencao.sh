#!/usr/bin/env bash
# Manutencao semanal da VM (1 GB / disco pequeno): libera cache de build e imagens de rollback antigas.
# Nao toca em volumes, banco, backups nem .env. Instalar: crontab deploy/oci/crontab-vm.txt (usuario ubuntu).
set -uo pipefail
echo "== $(date '+%F %T') manutencao =="
docker builder prune -f --filter 'until=72h' | tail -1
docker image prune -f | tail -1
# mantem so as 2 imagens de rollback mais recentes (antes-*) de cada repositorio
for repo in crispim-backend crispim-web; do
  docker images "$repo" --format '{{.Tag}} {{.CreatedAt}}' | grep '^antes-' | sort -k2 -r | awk 'NR>2{print $1}' \
    | while read -r tag; do docker rmi "$repo:$tag" >/dev/null 2>&1 && echo "removida $repo:$tag"; done
done
journalctl --vacuum-size=100M >/dev/null 2>&1 || true
# vigia: backend sem saude responde fora do ar -> reinicia so ele
cd "$HOME/crispim-campos/deploy" || exit 0
if ! docker exec "$(docker compose -p crispim ps -q backend)" wget -qO- http://127.0.0.1:8080/actuator/health 2>/dev/null | grep -q UP; then
  echo "backend sem saude: reiniciando"; docker compose -p crispim restart backend
fi
free -m | sed -n 2p; df -h / | tail -1

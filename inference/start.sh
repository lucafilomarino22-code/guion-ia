#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
port="${LLAMA_PORT:-8787}"
if curl --noproxy '*' --max-time 2 -fs "http://127.0.0.1:$port/health" | grep -q '"status":"ok"'; then
  exit 0
fi
if [[ ! -x bin/llama-server || ! -s model4.gguf ]]; then
  bash setup.sh
fi
exec ./bin/llama-server --offline --host 127.0.0.1 --port "$port" --cors-origins localhost \
  --model ./model4.gguf --alias guion --threads "${LLAMA_THREADS:-2}" \
  --parallel 1 --ctx-size 4096 --cache-ram 128 --reasoning off \
  --no-webui --no-slots --no-warmup --verbosity 2

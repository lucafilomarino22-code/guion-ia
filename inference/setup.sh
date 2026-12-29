#!/usr/bin/env bash
# Linux x86_64. Solo descarga archivos públicos con versiones e integridad fijadas.
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(uname -sm)" != "Linux x86_64" ]]; then
  echo "Esta instalación automática requiere Linux x86_64." >&2
  exit 1
fi
download() {
  local output=$1 sha=$2 url=$3
  if [[ -f "$output" ]] && echo "$sha  $output" | sha256sum --status -c; then
    return
  fi
  curl --progress-bar --proto '=https' -fL --retry 3 -o "$output.part" "$url"
  echo "$sha  $output.part" | sha256sum -c
  mv "$output.part" "$output"
}

download llama.tar.gz 0aeb71e7a2227da4e52ce64b9af50a5eb7d232730f846cd3d586392cbd50e0ff \
  https://github.com/ggml-org/llama.cpp/releases/download/b13718/llama-b13718-bin-ubuntu-x64.tar.gz
mkdir -p bin
tar -xzf llama.tar.gz --strip-components=1 -C bin
download model4.gguf 3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597 \
  https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf

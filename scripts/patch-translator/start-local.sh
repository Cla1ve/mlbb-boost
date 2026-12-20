#!/usr/bin/env bash
# Runner-local inference for public patch notes. No project secrets or executable model code.
set -euo pipefail
cd "$(mktemp -d)"
fetch() {
  curl -fsSL --retry 3 --max-time 480 "$1" -o "$2"
  echo "$3  $2" | sha256sum --check
}
fetch https://github.com/ggml-org/llama.cpp/releases/download/b13559/llama-b13559-bin-ubuntu-x64.tar.gz llama.tar.gz d631ae492143ce7c059d2625c33a729a91aa22a75b2c14392dee2ccea6b79ecb
fetch https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf qwen.gguf 3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597
tar -xzf llama.tar.gz
LD_LIBRARY_PATH="$PWD/llama-b13559" ./llama-b13559/llama-server -m qwen.gguf --host 127.0.0.1 --port 18543 --offline --no-ui -np 1 -c 8192 >server.log 2>&1 &
pid=$!
for i in {1..90}; do
  if curl -fs http://127.0.0.1:18543/health >/dev/null; then exit 0; fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 1
done
tail server.log
exit 1

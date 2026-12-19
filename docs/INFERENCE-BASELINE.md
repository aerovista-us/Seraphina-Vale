# NXCore Mini inference baseline

Qwen3:1.7b, GGUF Q4_K_M, Ollama llamacpp runner, 100% CPU. Model digest 8f68893c685c3ddff2aa3fffce2aa60a30bb2da65ca488b61fff134a4d1730e7. Model bytes 1359293444. Two threads, 2048 context, thinking disabled, 96 token maximum.

| Run | Seconds | Tokens | End-to-end tokens/s |
|---|---:|---:|---:|
| 1 | 8.06 | 68 | 8.44 |
| 2 | 4.55 | 65 | 14.27 |
| 3 | 4.55 | 65 | 14.27 |

Post-run container memory 1.727 GiB of 6 GiB limit; host available 26 GiB; swap zero. This is a snapshot, not peak memory. Benchmark exit 0. Loopback only. Direct llama.cpp comparison and persona quality acceptance pending.

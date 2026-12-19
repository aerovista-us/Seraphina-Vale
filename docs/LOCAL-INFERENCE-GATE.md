# Local inference admission

NXCore Mini: i5-6500T, four cores; 27 GiB available RAM and 69 GiB root free at previous probe. Docker access denied to remote account. Do not change group membership or socket permissions.

Evaluate a locally installed 1–3B quantized model, no cloud routing, two inference threads, 2048 context, 320 output tokens, one concurrent request. Measure cold/warm latency, peak memory, swap and host workload impact. Use synthetic prompts only. Verify actual model identity, response quality and crisis fallback. Stop evaluation if existing workloads degrade. Keep loopback-only endpoints. No production admission without evidence. Model download and runtime installation not performed. Browser voice remains fallback; no custom voice claims.

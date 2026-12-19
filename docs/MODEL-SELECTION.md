# Model selection

Qwen3 1.7B selected for development, not production. Generic warm runs 4.55s, 14.27 effective tokens/s. Moon card persona test 9.63s, 60 tokens, normal stop. Qwen3 4B generic runs 21.24/14.53/14.52s, all truncated planning text; corrected persona test with think=false and /no_think still truncated after 40.9s. Keep 4B research only. Standalone llama.cpp comparison pending. Response guard rejects length termination and obvious planning prefixes; heuristic only, not a comprehensive safety filter. Full regression and live gateway acceptance pending.

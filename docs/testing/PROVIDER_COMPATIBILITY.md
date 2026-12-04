# Provider Compatibility Testing

**Status:** Manual provider workflows are the only baseline until separate gates pass.

Provider tests must:

1. Assert the provider's actual capability state.
2. Keep unknown, stale, ambiguous, or unreviewed automation disabled.
3. Show an effective manual fallback.
4. Verify UI drift behavior does not break project or memory features.
5. Record account, region, capability, source/version, review date, reviewer, and recheck triggers.
6. Re-run compatibility when terms, UI, adapter, runtime, or provider directives change.

No current test asserts that ChatGPT, Gemini, Claude, DeepSeek, Grok, Qwen, or Kimi automation is permitted or compatible.

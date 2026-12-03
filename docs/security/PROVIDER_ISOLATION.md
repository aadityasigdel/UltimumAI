# Provider and Local-Server Isolation

**Status:** Provider website automation disabled pending human evidence review; provider session and MCP boundaries are design requirements only. Local STDIO execution is blocked pending OS-enforced isolation evidence.
**Requirements:** `REQ-PROV-001`–`REQ-PROV-005`, `REQ-SEC-001`–`REQ-SEC-004`, `REQ-MCP-001`–`REQ-MCP-004`, `REQ-REL-003`, `REQ-COMPAT-001`.

## Provider automation evidence register

Research basis is the provider consumer evidence in [TECHNICAL_RESEARCH.md](../architecture/TECHNICAL_RESEARCH.md), accessed 2026-12-03. It is a public-source research register, not a human-maintainer permission record, legal opinion, or provider authorization. The current record state below is **unverified; human reviewer pending** for every provider. “Reviewed scope” means the source text/limitations examined in that research register, not that an applicable account/jurisdiction was certified. Current technical automated capability is also **not demonstrated**. Manual user-mediated use remains the baseline.

| Provider | Evidence/status and reviewed scope | Unresolved scope / reviewer | Automation gate |
|---|---|---|---|
| ChatGPT | OpenAI Terms of Use, Rest of World page, accessed 2026-12-03; research notes effective 2026-01-01 and an express restriction on automatic/programmatic extraction of data or Output. Consumer individual-service scope reviewed. | EEA/Switzerland/UK separate terms, organization-linked/business/API accounts, exact browser workflow and user jurisdiction unresolved. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; no blanket conclusion from the researched clause. |
| Gemini | Google Terms of Service, accessed 2026-12-03; research notes effective 2026-07-30, conditional machine-readable-instructions clause for automated access; fetched version indicated Nepal. | Complete consumer Gemini service terms/directives, applicable region, authenticated account, service and feature variants unresolved; developer/API terms not substituted. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; conditional clause is not UAW permission. |
| Claude | Anthropic Consumer Terms of Service, accessed 2026-12-03; consumer scope for Claude.ai/Pro; research notes restrictions on scraping/harvesting and automated/non-human access subject to stated exceptions. | Supported-region, service/add-on and account variants, exact workflow and interpretation unresolved; commercial/API terms are distinct. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; no exception is presumed to apply. |
| DeepSeek | DeepSeek Terms of Use, English locale rendering, accessed 2026-12-03; research notes 2026-03-27 update and a clause mentioning copying/capturing content using robots, spiders or other automatic setups. | Locale, jurisdiction, account/feature and exact workflow scope unresolved; terms note jurisdictional variation. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; no global interpretation is made. |
| Grok | SpaceXSI Consumer Terms of Service, accessed 2026-12-03; research notes 2026-10-27 update, consumer scope, provider-owned “Agentic Actions,” and separate regional/enterprise terms. | EEA/UK/Switzerland terms, accounts/features and whether any external client workflow is covered remain unresolved. Provider-owned agentic feature is not third-party authorization. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; silence is not permission. |
| Qwen | Official Qwen terms route, accessed 2026-12-03; dynamic page redirected to qwen.ai/termsservice; research records a search-result date 2026-09-10 and text against automated/programmatic extraction. | Exact rendered version, section, source completeness, regional/signed-in/plan/feature variants and specific workflow unresolved. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; dynamic-source uncertainty prevents certification. |
| Kimi | Official English terms text and mainland-China official terms text, accessed 2026-12-03; research notes English effective 2026-11-12 / updated 2026-11-05, mainland geographic scope, and an automated-operation clause in Chinese text (paraphrased, not certified translation). | Non-mainland consumer terms were not verified; mainland clause translation and account/feature scope are not certified or generalizable. **Permission state: unknown/unverified; human reviewer: pending.** | Submission, extraction and result insertion all disabled; no terms are generalized across regions. |

For all providers, only a human maintainer may record a permission state after reviewing current official terms or explicit written authorization for the exact capability, jurisdiction, account/service and behavior. Record source/version/effective date where available, review date, reviewer identity, restrictions and recheck triggers. Do not convert research-source evidence into `permitted` automatically. The precise state remains unverified until that human record exists.

## Provider website boundary

Provider web contents are remote and untrusted: no Node integration, privileged preload, generic IPC, local tool access, or ability to authorize MCP. The main process owns each provider's distinct session partition and teardown. Cookie/local-storage/session databases are not project data and are excluded from exports and ordinary logs. Navigation, popups, permissions, external protocols, logout/clear-data and webContents cleanup require implementation tests. Session partitioning is not proof of complete security.

## Local MCP server / STDIO boundary

MCP server metadata, instructions, requests, and results are untrusted. UAW remains the host and local policy engine remains authoritative. No MCP server gets unrestricted Electron/main-process access. The initial local MCP slice may only use read-only tools scoped to explicitly selected project data.

**Pre-implementation gate:** do not launch any local STDIO server until a prototype demonstrates OS-enforced isolation that (a) confines the server to the explicitly selected project data with read-only access and (b) blocks unrelated filesystem access, child-process creation, and network access. Host path checks, tool descriptors, read-only declarations, allowlists, and user approval are not a sandbox. If this boundary cannot be demonstrated, do not launch the server; defer that implementation slice. This is a requirement, not a delivered capability or evidence of a current sandbox.

Executable-plugin isolation is independently blocked under [PLUGIN_SECURITY.md](PLUGIN_SECURITY.md); passing one isolation gate does not imply the other passes.

## Gate evaluation and re-review

An automated provider behavior remains disabled unless both the exact technical capability and a separate, complete, current, unambiguous human-maintainer permission record cover the same behavior/provider/region/account/service. Unknown, stale, ambiguous, conflicting, incomplete, unreviewed, revoked or out-of-scope means disabled. Re-review is required for terms/directive, account, region, service, UI, adapter, runtime or capability changes, credible incident/conflict, and before release. No legal approval is claimed.

## References

`REQUIREMENTS.md`; [TECHNICAL_RESEARCH.md](../architecture/TECHNICAL_RESEARCH.md); [PROVIDER_ADAPTERS.md](../architecture/PROVIDER_ADAPTERS.md); [PROCESS_ARCHITECTURE.md](../architecture/PROCESS_ARCHITECTURE.md); [MCP_RUNTIME.md](../architecture/MCP_RUNTIME.md); [TOOL_BRIDGE.md](../architecture/TOOL_BRIDGE.md); [PLUGIN_SYSTEM.md](../architecture/PLUGIN_SYSTEM.md).

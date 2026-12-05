export const SUPPORTED_PROVIDER_IDS = [
  'chatgpt',
  'gemini',
  'claude',
  'deepseek',
  'grok',
  'qwen',
  'kimi'
] as const

export type ProviderId = (typeof SUPPORTED_PROVIDER_IDS)[number]

export interface ProviderPartitionRecord {
  readonly provider: ProviderId
  readonly partition: `persist:${ProviderId}`
  readonly entryUrl: string
  readonly allowedOrigins: readonly string[]
}

const providerRecords: readonly ProviderPartitionRecord[] = Object.freeze([
  {
    provider: 'chatgpt',
    partition: 'persist:chatgpt',
    entryUrl: 'https://chatgpt.com/',
    allowedOrigins: ['https://chatgpt.com', 'https://auth.openai.com']
  },
  {
    provider: 'gemini',
    partition: 'persist:gemini',
    entryUrl: 'https://gemini.google.com/app',
    allowedOrigins: ['https://gemini.google.com', 'https://accounts.google.com']
  },
  {
    provider: 'claude',
    partition: 'persist:claude',
    entryUrl: 'https://claude.ai/new',
    allowedOrigins: ['https://claude.ai', 'https://accounts.anthropic.com']
  },
  {
    provider: 'deepseek',
    partition: 'persist:deepseek',
    entryUrl: 'https://chat.deepseek.com/',
    allowedOrigins: ['https://chat.deepseek.com', 'https://passport.deepseek.com']
  },
  {
    provider: 'grok',
    partition: 'persist:grok',
    entryUrl: 'https://grok.com/',
    allowedOrigins: ['https://grok.com', 'https://x.com']
  },
  {
    provider: 'qwen',
    partition: 'persist:qwen',
    entryUrl: 'https://chat.qwen.ai/',
    allowedOrigins: ['https://chat.qwen.ai', 'https://account.aliyun.com']
  },
  {
    provider: 'kimi',
    partition: 'persist:kimi',
    entryUrl: 'https://kimi.com/',
    allowedOrigins: ['https://kimi.com', 'https://www.kimi.com']
  }
])

export const providerPartitionRecords: readonly ProviderPartitionRecord[] = providerRecords

export function getProviderPartitionRecord(provider: string): ProviderPartitionRecord {
  const record = providerRecords.find((candidate) => candidate.provider === provider)
  if (!record) throw new TypeError(`Unsupported provider: ${provider}`)
  return record
}

export function isAllowedProviderUrl(provider: ProviderId, value: string): boolean {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password) return false
    return getProviderPartitionRecord(provider).allowedOrigins.includes(url.origin)
  } catch {
    return false
  }
}

export function isSupportedProviderId(value: unknown): value is ProviderId {
  return (
    typeof value === 'string' &&
    providerRecords.some((record) => record.provider === value)
  )
}

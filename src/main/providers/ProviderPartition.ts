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
  readonly allowedOrigins: readonly string[]
}

const providerRecords: readonly ProviderPartitionRecord[] = Object.freeze([
  {
    provider: 'chatgpt',
    partition: 'persist:chatgpt',
    allowedOrigins: ['https://chatgpt.com', 'https://auth.openai.com']
  },
  {
    provider: 'gemini',
    partition: 'persist:gemini',
    allowedOrigins: ['https://gemini.google.com', 'https://accounts.google.com']
  },
  {
    provider: 'claude',
    partition: 'persist:claude',
    allowedOrigins: ['https://claude.ai', 'https://accounts.anthropic.com']
  },
  {
    provider: 'deepseek',
    partition: 'persist:deepseek',
    allowedOrigins: ['https://chat.deepseek.com', 'https://passport.deepseek.com']
  },
  {
    provider: 'grok',
    partition: 'persist:grok',
    allowedOrigins: ['https://grok.com', 'https://x.com']
  },
  {
    provider: 'qwen',
    partition: 'persist:qwen',
    allowedOrigins: ['https://chat.qwen.ai', 'https://account.aliyun.com']
  },
  {
    provider: 'kimi',
    partition: 'persist:kimi',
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

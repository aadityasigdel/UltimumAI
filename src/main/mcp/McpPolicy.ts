import { createHash } from 'node:crypto'

// Pure, side-effect-free policy helpers for the host-side MCP slice.
// Descriptors and arguments are untrusted input: anything outside the small
// supported subset is rejected (fail closed) rather than interpreted.

export type ScalarType = 'string' | 'number' | 'integer' | 'boolean'

export type PropertySchema = {
  type: ScalarType
  maxLength?: number
  minimum?: number
  maximum?: number
}

export type ToolInputSchema = {
  type: 'object'
  properties: Record<string, PropertySchema>
  required: string[]
  additionalProperties: false
}

export type ValidatedTool = {
  name: string
  description: string
  inputSchema: ToolInputSchema
  readOnly: boolean
  revision: string
}

// A grant is trusted local configuration. It pins a tool to one server and one
// exact descriptor revision. Discovery alone never creates a grant.
export type ToolGrant = {
  readonly serverId: string
  readonly toolName: string
  readonly descriptorRevision: string
  // Names of string arguments that are project-relative paths.
  readonly pathArguments: readonly string[]
}

export type DescriptorValidation = { ok: true; tools: ValidatedTool[] } | { ok: false }

export type GrantDecision =
  | { allowed: true; grant: ToolGrant }
  | {
      allowed: false
      reason: 'TOOL_NOT_GRANTED' | 'TOOL_NOT_READ_ONLY' | 'DESCRIPTOR_CHANGED' | 'GRANT_INVALID'
    }

const TOOL_NAME = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/
const PROPERTY_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/
const SCALAR_TYPES = new Set<string>(['string', 'number', 'integer', 'boolean'])
const PROPERTY_KEYS = new Set(['type', 'maxLength', 'minimum', 'maximum', 'description', 'title'])
const SCHEMA_KEYS = new Set([
  'type',
  'properties',
  'required',
  'additionalProperties',
  'description',
  'title'
])
const MAX_TOOLS = 100
const MAX_PROPERTIES = 20
const MAX_DESCRIPTION = 2_000
const DEFAULT_MAX_STRING = 4_096
const MAX_STRING_CEILING = 65_536

function hasOwn(target: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key)
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (isPlainRecord(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

export function hashValue(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex')
}

function parseProperty(raw: unknown): PropertySchema | null {
  if (!isPlainRecord(raw)) return null
  for (const key of Object.keys(raw)) if (!PROPERTY_KEYS.has(key)) return null
  const type = raw.type
  if (typeof type !== 'string' || !SCALAR_TYPES.has(type)) return null
  const property: PropertySchema = { type: type as ScalarType }
  for (const key of ['maxLength', 'minimum', 'maximum'] as const) {
    const value = raw[key]
    if (value === undefined) continue
    if (typeof value !== 'number' || !Number.isFinite(value)) return null
    property[key] = value
  }
  if (property.maxLength !== undefined) {
    if (
      property.type !== 'string' ||
      !Number.isInteger(property.maxLength) ||
      property.maxLength < 0 ||
      property.maxLength > MAX_STRING_CEILING
    ) {
      return null
    }
  }
  if (
    (property.minimum !== undefined || property.maximum !== undefined) &&
    property.type !== 'number' &&
    property.type !== 'integer'
  ) {
    return null
  }
  return property
}

function parseSchema(raw: unknown): ToolInputSchema | null {
  if (!isPlainRecord(raw)) return null
  for (const key of Object.keys(raw)) if (!SCHEMA_KEYS.has(key)) return null
  if (raw.type !== 'object' || raw.additionalProperties !== false) return null
  if (!isPlainRecord(raw.properties)) return null
  const names = Object.keys(raw.properties)
  if (names.length > MAX_PROPERTIES) return null
  const properties: Record<string, PropertySchema> = {}
  for (const name of names) {
    if (!PROPERTY_NAME.test(name)) return null
    const property = parseProperty(raw.properties[name])
    if (!property) return null
    properties[name] = property
  }
  let required: string[] = []
  if (raw.required !== undefined) {
    if (!Array.isArray(raw.required)) return null
    const seen = new Set<string>()
    for (const entry of raw.required) {
      if (typeof entry !== 'string' || !hasOwn(properties, entry) || seen.has(entry)) return null
      seen.add(entry)
    }
    required = [...seen].sort()
  }
  return { type: 'object', properties, required, additionalProperties: false }
}

export function validateToolDescriptors(raw: unknown): DescriptorValidation {
  if (!isPlainRecord(raw) || !Array.isArray(raw.tools) || raw.tools.length > MAX_TOOLS) {
    return { ok: false }
  }
  const tools: ValidatedTool[] = []
  const seen = new Set<string>()
  for (const entry of raw.tools) {
    if (!isPlainRecord(entry)) return { ok: false }
    const name = entry.name
    if (typeof name !== 'string' || !TOOL_NAME.test(name) || seen.has(name)) return { ok: false }
    seen.add(name)
    const description = entry.description === undefined ? '' : entry.description
    if (typeof description !== 'string' || description.length > MAX_DESCRIPTION) {
      return { ok: false }
    }
    const inputSchema = parseSchema(entry.inputSchema)
    if (!inputSchema) return { ok: false }
    if (entry.annotations !== undefined && !isPlainRecord(entry.annotations)) {
      return { ok: false }
    }
    const readOnly =
      isPlainRecord(entry.annotations) && entry.annotations.readOnlyHint === true
    const body = { name, description, inputSchema, readOnly }
    tools.push({ ...body, revision: hashValue(body) })
  }
  return { ok: true, tools }
}

export function evaluateToolGrant(
  serverId: string,
  tool: ValidatedTool,
  grants: readonly ToolGrant[]
): GrantDecision {
  const grant = grants.find((entry) => entry.serverId === serverId && entry.toolName === tool.name)
  if (!grant) return { allowed: false, reason: 'TOOL_NOT_GRANTED' }
  // The read-only declaration is a necessary condition only. It is server
  // supplied and is not a sandbox; the grant and the OS gate are the controls.
  if (!tool.readOnly) return { allowed: false, reason: 'TOOL_NOT_READ_ONLY' }
  if (grant.descriptorRevision !== tool.revision) {
    return { allowed: false, reason: 'DESCRIPTOR_CHANGED' }
  }
  for (const name of grant.pathArguments) {
    if (tool.inputSchema.properties[name]?.type !== 'string') {
      return { allowed: false, reason: 'GRANT_INVALID' }
    }
  }
  return { allowed: true, grant }
}

export function validateArguments(
  schema: ToolInputSchema,
  raw: unknown
): Record<string, unknown> | null {
  if (!isPlainRecord(raw)) return null
  const result: Record<string, unknown> = {}
  for (const key of Object.keys(raw)) {
    const property = schema.properties[key]
    if (!hasOwn(schema.properties, key) || !property) return null
    const value = raw[key]
    switch (property.type) {
      case 'string':
        if (typeof value !== 'string') return null
        if (value.length > (property.maxLength ?? DEFAULT_MAX_STRING)) return null
        break
      case 'boolean':
        if (typeof value !== 'boolean') return null
        break
      case 'number':
      case 'integer':
        if (typeof value !== 'number' || !Number.isFinite(value)) return null
        if (property.type === 'integer' && !Number.isInteger(value)) return null
        if (property.minimum !== undefined && value < property.minimum) return null
        if (property.maximum !== undefined && value > property.maximum) return null
        break
    }
    result[key] = value
  }
  for (const key of schema.required) if (!hasOwn(result, key)) return null
  return result
}

import { promises as fs } from 'node:fs'
import path from 'node:path'

// Project-root path guard (REQ-WORK-002, MCP_RUNTIME.md "canonicalizes and
// validates project-root paths ... before any read").
//
// This complements, and does NOT replace, OS-enforced isolation: a check here
// is a time-of-check result, and the returned real path can still race with
// filesystem changes. It exists to reject traversal, absolute and device
// paths, and symlink escape before any tool argument reaches a server.

export type PathResolution = { ok: true; path: string } | { ok: false }

const DENY: PathResolution = { ok: false }
const MAX_PATH_LENGTH = 1_024
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i

function isInside(root: string, target: string): boolean {
  const normalise = (value: string): string =>
    process.platform === 'win32' ? value.toLowerCase() : value
  const relative = path.relative(normalise(root), normalise(target))
  if (relative === '') return true
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

// Resolves symlinks for the deepest existing ancestor and re-appends the
// not-yet-existing tail. A dangling symlink is treated as a denial because it
// could later point outside the project root.
async function realpathOfExistingAncestor(target: string): Promise<string | null> {
  let current = target
  const tail: string[] = []
  for (;;) {
    try {
      const real = await fs.realpath(current)
      return tail.length === 0 ? real : path.join(real, ...tail.reverse())
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== 'ENOENT' && code !== 'ENOTDIR') return null
      try {
        await fs.lstat(current)
        return null
      } catch {
        // Not present at all: walk up.
      }
      const parent = path.dirname(current)
      if (parent === current) return null
      tail.push(path.basename(current))
      current = parent
    }
  }
}

export async function resolveWithinProjectRoot(
  root: unknown,
  candidate: unknown
): Promise<PathResolution> {
  if (typeof root !== 'string' || !path.isAbsolute(root)) return DENY
  if (
    typeof candidate !== 'string' ||
    candidate.length === 0 ||
    candidate.length > MAX_PATH_LENGTH ||
    candidate.includes('\0')
  ) {
    return DENY
  }
  // Only project-relative paths are accepted. Absolute, UNC, drive-relative
  // and colon-bearing (alternate data stream) forms are rejected outright.
  if (
    path.isAbsolute(candidate) ||
    candidate.startsWith('\\') ||
    candidate.startsWith('/') ||
    candidate.includes(':')
  ) {
    return DENY
  }
  for (const segment of candidate.split(/[\\/]/)) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') return DENY
    if (segment.endsWith('.') || segment.endsWith(' ')) return DENY
    if (WINDOWS_DEVICE.test(segment)) return DENY
  }

  let realRoot: string
  try {
    realRoot = await fs.realpath(root)
  } catch {
    return DENY
  }
  const real = await realpathOfExistingAncestor(path.resolve(realRoot, candidate))
  if (real === null || !isInside(realRoot, real)) return DENY
  return { ok: true, path: real }
}

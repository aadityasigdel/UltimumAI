import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { resolveWithinProjectRoot } from '../src/main/mcp/ProjectPathGuard'

let sandbox: string
let root: string
let outside: string

beforeAll(async () => {
  sandbox = await mkdtemp(path.join(os.tmpdir(), 'uaw-mcp-path-'))
  root = path.join(sandbox, 'project')
  outside = path.join(sandbox, 'outside')
  await mkdir(path.join(root, 'notes'), { recursive: true })
  await mkdir(outside, { recursive: true })
  await writeFile(path.join(root, 'notes', 'a.txt'), 'inside')
  await writeFile(path.join(outside, 'secret.txt'), 'outside')
})

afterAll(async () => {
  await rm(sandbox, { recursive: true, force: true })
})

describe('project path guard', () => {
  it('resolves an existing project-relative file to its real path', async () => {
    const result = await resolveWithinProjectRoot(root, 'notes/a.txt')
    expect(result.ok).toBe(true)
    if (result.ok) expect(path.basename(result.path)).toBe('a.txt')
  })

  it('accepts a not-yet-existing path that is still inside the root', async () => {
    expect((await resolveWithinProjectRoot(root, 'notes/new.txt')).ok).toBe(true)
  })

  it('accepts the root itself', async () => {
    expect((await resolveWithinProjectRoot(root, '.')).ok).toBe(true)
  })

  it.each([
    ['parent traversal', '../outside/secret.txt'],
    ['embedded traversal', 'notes/../../outside/secret.txt'],
    ['backslash traversal', 'notes\\..\\..\\outside\\secret.txt'],
    ['absolute posix path', '/etc/passwd'],
    ['absolute drive path', 'C:\\Windows\\win.ini'],
    ['drive-relative path', 'C:win.ini'],
    ['UNC path', '\\\\server\\share\\file'],
    ['alternate data stream', 'notes/a.txt:stream'],
    ['reserved device name', 'notes/NUL'],
    ['reserved device name with extension', 'con.txt'],
    ['trailing dot segment', 'notes./a.txt'],
    ['trailing space segment', 'notes /a.txt'],
    ['NUL byte', 'notes/a.txt\0.png'],
    ['empty string', ''],
    ['oversized path', 'a/'.repeat(600)]
  ])('denies %s', async (_label, candidate) => {
    expect((await resolveWithinProjectRoot(root, candidate)).ok).toBe(false)
  })

  it.each([
    ['number', 5],
    ['null', null],
    ['object', { path: 'a' }]
  ])('denies a non-string candidate (%s)', async (_label, candidate) => {
    expect((await resolveWithinProjectRoot(root, candidate)).ok).toBe(false)
  })

  it('denies a relative or missing root', async () => {
    expect((await resolveWithinProjectRoot('relative/root', 'a')).ok).toBe(false)
    expect((await resolveWithinProjectRoot(path.join(sandbox, 'nope'), 'a')).ok).toBe(false)
    expect((await resolveWithinProjectRoot(undefined, 'a')).ok).toBe(false)
  })

  it('denies a symlink that escapes the project root', async (context) => {
    const link = path.join(root, 'escape')
    try {
      await symlink(outside, link, 'junction')
    } catch {
      // Creating links can need privileges (notably on Windows); not a failure.
      context.skip()
      return
    }
    expect((await resolveWithinProjectRoot(root, 'escape/secret.txt')).ok).toBe(false)
    expect((await resolveWithinProjectRoot(root, 'escape/not-yet.txt')).ok).toBe(false)
  })

  it('denies a dangling symlink', async (context) => {
    const link = path.join(root, 'dangling')
    try {
      await symlink(path.join(outside, 'does-not-exist'), link, 'junction')
    } catch {
      context.skip()
      return
    }
    expect((await resolveWithinProjectRoot(root, 'dangling')).ok).toBe(false)
  })
})

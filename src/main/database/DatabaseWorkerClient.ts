import { Worker } from 'node:worker_threads'
import initialMigration from './migrations/001_initial.sql?raw'
import { DatabaseUnavailableError, ProjectOperationDeniedError } from './errors.mjs'
import type { Project } from '../projects/ProjectRepository'

type WorkerResponse =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; code: 'DATABASE_UNAVAILABLE' | 'PROJECT_DENIED' }

export class DatabaseWorkerClient {
  private readonly worker: Worker
  private readonly pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >()
  private nextId = 0
  private failed = false
  private closed = false
  private closePromise: Promise<void> | null = null

  constructor(databasePath: string) {
    this.worker = new Worker(new URL('./DatabaseWorker.mjs', import.meta.url), {
      workerData: { databasePath, initialMigration }
    })
    this.worker.on('message', (response: WorkerResponse) => this.onMessage(response))
    this.worker.on('error', () => this.failPending())
    this.worker.on('exit', () => {
      if (!this.closed) this.failPending()
    })
  }

  get threadId(): number {
    return this.worker.threadId
  }

  create(name: string): Promise<Project> {
    return this.request<Project>('create', { name })
  }

  get(id: string): Promise<Project | null> {
    return this.request<Project | null>('get', { id })
  }

  open(id: string): Promise<Project> {
    return this.request<Project>('open', { id })
  }

  rename(id: string, name: string): Promise<Project> {
    return this.request<Project>('rename', { id, name })
  }

  archive(id: string): Promise<Project> {
    return this.request<Project>('archive', { id })
  }

  list(): Promise<Project[]> {
    return this.request<Project[]>('list')
  }

  search(query: string): Promise<Project[]> {
    return this.request<Project[]>('search', { query })
  }

  fts5Available(): Promise<boolean> {
    return this.request<boolean>('fts5Available')
  }

  migrationVersions(): Promise<number[]> {
    return this.request<number[]>('migrationVersions')
  }

  close(): Promise<void> {
    if (!this.closePromise) {
      this.closePromise = this.closeWorker()
    }
    return this.closePromise
  }

  private async closeWorker(): Promise<void> {
    if (!this.failed && !this.closed) {
      try {
        await this.request<void>('close')
      } catch {
        this.failed = true
      }
    }
    this.closed = true
    await this.worker.terminate()
  }

  private request<T>(action: string, payload?: Record<string, unknown>): Promise<T> {
    if (this.failed || this.closed) {
      return Promise.reject(new DatabaseUnavailableError())
    }

    const id = ++this.nextId
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject
      })
      try {
        this.worker.postMessage({ id, action, payload })
      } catch {
        this.pending.delete(id)
        reject(new DatabaseUnavailableError())
      }
    })
  }

  private onMessage(response: WorkerResponse): void {
    const pending = this.pending.get(response.id)
    if (!pending) return
    this.pending.delete(response.id)

    if (response.ok) {
      pending.resolve(response.value)
    } else if (response.code === 'PROJECT_DENIED') {
      pending.reject(new ProjectOperationDeniedError())
    } else {
      pending.reject(new DatabaseUnavailableError())
    }
  }

  private failPending(): void {
    this.failed = true
    for (const pending of this.pending.values()) {
      pending.reject(new DatabaseUnavailableError())
    }
    this.pending.clear()
  }
}

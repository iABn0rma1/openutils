import type { Project, Resource } from './project'

export interface MockReply {
  status: number
  /** Milliseconds to wait before answering. */
  delay: number
  endpoint: string | null
  headers: Record<string, string>
  body: string
}
export interface Mock {
  handle(request: { method: string; url: string; body?: string }): MockReply
  reset(): void
}
export const MAKERS: Record<string, (random: () => number, arg: string | undefined, scope: any) => unknown>
export function seeded(text: string): () => number
export function record(config: Project, resource: Resource, index: number, now: number): Record<string, unknown>
export function fill(value: unknown, scope: any): unknown
export function reason(status: number): string
export function createMock(config: Project, options?: { now?: number; random?: () => number }): Mock

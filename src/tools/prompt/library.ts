import { blanks, parseTemplate } from './template'

export interface Version { id: string; at: number; note: string; text: string }
export interface Prompt { id: string; name: string; category: string; text: string; versions: Version[] }

export const MAX_PROMPTS = 500
const MAX_VERSIONS = 50
const MAX_TEXT = 100_000

let n = 0
export const newId = () => `${Date.now().toString(36)}-${(n++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const AT = Date.UTC(2026, 11, 1, 9)
const REVIEW = `You are a senior {{language=TypeScript}} developer reviewing a colleague's work.

Look for {{focus:bugs that would reach users|security holes|slow code|confusing names}} in the code below. For each problem, quote the line, say what goes wrong and show the fix. If the code is fine, say so instead of inventing problems.

Keep the tone {{tone:kind and direct|strict|encouraging}}.

{{code}}`

export const starter = (): Prompt[] => [
  {
    id: 'review', name: 'Code review', category: 'Coding', text: REVIEW,
    versions: [
      { id: 'review-1', at: AT, note: 'First try', text: 'You are an expert developer. Review the code below and list all problems.\n\n{{code}}' },
      { id: 'review-2', at: AT + 86_400_000, note: 'Asks for proof, allows "no problems"', text: REVIEW },
    ],
  },
  { id: 'error', name: 'Explain an error', category: 'Coding', versions: [], text: 'I am using {{tool=Node.js}} and got the error below while {{doing=starting my app}}.\n\nExplain what it means in two sentences. Then list the most likely causes, most likely first, each with a way to check it. Do not guess at code you have not seen. Ask me for it.\n\n{{error}}' },
  { id: 'rewrite', name: 'Rewrite for a reader', category: 'Writing', versions: [], text: 'Rewrite the text below for {{reader=a busy manager}}. Make it {{tone:friendly|formal|plain and short}} and no longer than {{length=120 words}}.\n\nKeep every fact and number. If something is unclear, list it at the end instead of filling it in.\n\n{{text}}' },
  { id: 'email', name: 'Difficult email', category: 'Writing', versions: [], text: 'Help me write an email to {{person}}. I need to {{goal=say no to a request}}, and I want us to stay on good terms.\n\nWhat they should know: {{facts}}\n\nWrite {{count:two|three}} versions that differ in how direct they are. No apologies unless I did something wrong.' },
  { id: 'teach', name: 'Teach me something', category: 'Learning', versions: [], text: 'Teach me {{topic}}. I already know {{background=the basics}}.\n\nStart with one example from {{world:everyday life|cooking|sport|music}}, then explain the idea behind it. Finish with three questions that show whether I understood, and wait for my answers before giving yours.' },
  { id: 'notes', name: 'Meeting notes to actions', category: 'Work', versions: [], text: 'Turn these meeting notes into a list of actions. For each one give the owner, the task and the date.\n\nWrite "not decided" where the notes do not say. Then list open questions separately.\n\nTeam: {{team}}\nNotes:\n{{notes}}' },
]

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const list = (v: unknown): any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : [])

/** Reads prompts from a file, a link or storage, and drops anything that is not one. */
export function readPrompts(raw: unknown): Prompt[] {
  const items = Array.isArray(raw) ? raw : (raw as { prompts?: unknown } | null)?.prompts
  const ids = new Set<string>()
  return list(items).slice(0, MAX_PROMPTS).flatMap((p) => {
    if (typeof p.text !== 'string') return []
    let id = str(p.id, 60) || newId()
    if (ids.has(id)) id = newId()
    ids.add(id)
    const versions = list(p.versions).filter((v) => typeof v.text === 'string').slice(-MAX_VERSIONS)
      .map((v) => ({ id: str(v.id, 60) || newId(), at: Number.isFinite(v.at) && Math.abs(v.at) < 8e15 ? v.at : 0, note: str(v.note, 200), text: str(v.text, MAX_TEXT) }))
    return [{ id, name: str(p.name, 100).trim() || 'Untitled', category: str(p.category, 40).trim(), text: str(p.text, MAX_TEXT), versions }]
  })
}

/** Adds imported prompts, skipping ones that are already there word for word. */
export function merge(have: Prompt[], more: Prompt[]): { prompts: Prompt[]; added: Prompt[] } {
  const added: Prompt[] = []
  for (const p of more) {
    const all = [...have, ...added]
    if (all.length >= MAX_PROMPTS || all.some((x) => x.name === p.name && x.text === p.text)) continue
    added.push(all.some((x) => x.id === p.id) ? { ...p, id: newId() } : p)
  }
  return { prompts: [...have, ...added], added }
}

export const saveVersion = (p: Prompt, now: number): Prompt =>
  p.versions.at(-1)?.text === p.text ? p : { ...p, versions: [...p.versions, { id: newId(), at: now, note: '', text: p.text }].slice(-MAX_VERSIONS) }

export const categories = (prompts: Prompt[]) => [...new Set(prompts.map((p) => p.category || 'Other'))].sort((a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b)))

export const toJson = (prompts: Prompt[]) => JSON.stringify({ app: 'openutils-prompts', version: 1, prompts }, null, 2)

export function toMarkdown(prompts: Prompt[]): string {
  const line = (s: string) => s.replace(/\s+/g, ' ').replace(/([\\`*_[\]<>#|])/g, '\\$1')
  return `# Prompts\n${categories(prompts).map((c) => `\n## ${line(c)}\n${prompts.filter((p) => (p.category || 'Other') === c).map((p) => {
    // The fence has to be longer than any run of backticks inside the prompt.
    const fence = '`'.repeat(Math.max(3, ...[...p.text.matchAll(/`+/g)].map((m) => m[0].length + 1)))
    const names = blanks(parseTemplate(p.text)).map((b) => b.name)
    return `\n### ${line(p.name)}\n${names.length ? `\nBlanks: ${names.map(line).join(', ')}\n` : ''}\n${fence}text\n${p.text}\n${fence}\n`
  }).join('')}`).join('')}`
}

export const fileName = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'prompt'

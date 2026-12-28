import { useEffect, useState, type ReactNode } from 'react'
import { Editor } from '../../components/Editor'
import { Note } from '../../components/ui'
import { fieldOk, METHODS, pathOk, STATUSES, TYPES, type Endpoint, type Field, type Method, type Resource } from './project'

/** A text box that only passes on values that make sense, and says why when they do not. */
export function CheckedInput({ value, check, onChange, label, className = '' }: { value: string; check: (v: string) => string | null; onChange: (v: string) => void; label: string; className?: string }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const problem = draft === value ? null : check(draft)
  return (
    <span className="block min-w-0">
      <input className={`field w-full font-mono ${className}`} aria-label={label} aria-invalid={!!problem} value={draft} spellCheck={false} autoComplete="off"
        onChange={(e) => {
          setDraft(e.target.value)
          if (!check(e.target.value)) onChange(e.target.value)
        }}
        onBlur={() => problem && setDraft(value)}
      />
      {problem && <span role="alert" className="mt-1 block text-sm text-bad">{problem}</span>}
    </span>
  )
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm"><span>{label}</span><span className="min-w-0">{children}</span></label>
)

export function EndpointSettings({ e, onChange, onRemove }: { e: Endpoint; onChange: (e: Endpoint) => void; onRemove: () => void }) {
  const set = (p: Partial<Endpoint>) => onChange({ ...e, ...p })
  const own = e.action === 'custom'
  let broken = ''
  if (own && e.body.trim())
    try {
      JSON.parse(e.body)
    } catch {
      broken = 'This response is not valid JSON yet. Placeholders need quotes around them, like "{{params.id}}".'
    }
  return (
    <div className="space-y-3 border-t border-line bg-bg/50 p-4">
      {own && <Row label="Method"><select className="field" value={e.method} onChange={(x) => set({ method: x.target.value as Method })}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select></Row>}
      <Row label="Path"><CheckedInput label="Path" value={e.path} check={(v) => (pathOk(v) ? (own || e.action === 'list' || e.action === 'create' || /\/(:id|\{id\})(\/|$)/.test(v) ? null : 'This one needs :id in its path.') : 'Start with / and use letters, digits and - _ . : only.')} onChange={(path) => set({ path })} /></Row>
      <Row label="Status code">
        <select className="field w-full" value={e.status} onChange={(x) => set({ status: Number(x.target.value) })}>
          {(STATUSES.some(([s]) => s === e.status) ? STATUSES : [[e.status, 'Custom'] as [number, string], ...STATUSES]).map(([s, n]) => <option key={s} value={s}>{s} {n}</option>)}
        </select>
      </Row>
      <Row label="Wait before reply"><span className="flex items-center gap-2"><input type="number" min={0} max={10000} step={100} className="field w-28" value={e.delay} onChange={(x) => set({ delay: Math.min(10000, Math.max(0, Math.round(Number(x.target.value)) || 0)) })} /> ms</span></Row>
      <Row label="Fail at random"><span className="flex items-center gap-2"><input type="number" min={0} max={100} step={5} className="field w-28" value={e.fail} onChange={(x) => set({ fail: Math.min(100, Math.max(0, Math.round(Number(x.target.value)) || 0)) })} /> % of requests</span></Row>
      {own && (
        <div>
          <p className="mb-1 text-sm">Response</p>
          <Editor bare value={e.body} onChange={(body) => set({ body })} label="Response JSON" language="json" className="h-44 rounded-md border border-line" placeholder='{"ok": true}' />
          <p className="mt-2 text-sm leading-relaxed text-soft">
            Use <code>{'{{params.id}}'}</code>, <code>{'{{query.page}}'}</code>, <code>{'{{body.email}}'}</code>, <code>{'{{now}}'}</code>, or made-up data such as <code>{'{{fullName}}'}</code> and <code>{'{{integer:1-10}}'}</code>.
          </p>
          {broken && <div className="mt-2"><Note tone="bad">{broken}</Note></div>}
        </div>
      )}
      <button type="button" className="btn" onClick={onRemove}>Remove endpoint</button>
    </div>
  )
}

export function FieldTable({ resource, others, onChange }: { resource: Resource; others: string[]; onChange: (fields: Field[], touched: string) => void }) {
  const { fields } = resource
  const set = (i: number, p: Partial<Field>) => onChange(fields.map((f, k) => (k === i ? { ...f, ...p } : f)), fields[i].name)
  const clash = (i: number) => (v: string) => {
    if (!v || !fieldOk(v)) return 'Give the field a name.'
    const rest = fields.filter((_, k) => k !== i).map((f) => f.name)
    return rest.includes(v) ? 'That name is taken.' : rest.some((n) => n.startsWith(`${v}.`) || v.startsWith(`${n}.`)) ? 'That clashes with a nested field.' : null
  }
  const add = () => {
    let n = fields.length
    while (fields.some((f) => f.name === `field${n}`)) n++
    onChange([...fields, { name: `field${n}`, type: 'word', arg: '' }], '')
  }
  return (
    <div>
      <ul className="divide-y divide-line">
        {fields.map((f, i) => {
          const hint = TYPES.find(([t]) => t === f.type)?.[2]
          if (f.name === 'id')
            return (
              <li key="id" className="flex items-center gap-3 py-2 text-sm"><span className="font-mono font-bold">id</span>
                <select className="field ml-auto" aria-label="Kind of id" value={f.type} onChange={(e) => set(i, { type: e.target.value })}><option value="id">Counts up</option><option value="uuid">UUID</option></select>
              </li>
            )
          return (
            <li key={i} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2 py-2">
              <CheckedInput label={`Field ${i} name`} value={f.name} check={clash(i)} onChange={(name) => set(i, { name })} />
              <select className="field min-w-0" aria-label={`${f.name} kind of data`} value={f.type} onChange={(e) => set(i, { type: e.target.value, arg: e.target.value === 'ref' ? others[0] : e.target.value === 'fixed' ? '"text"' : e.target.value === 'choice' ? 'one, two, three' : '' })}>
                {TYPES.map(([t, n]) => <option key={t} value={t}>{n}</option>)}
                {(others.length > 0 || f.type === 'ref') && <option value="ref">Link to a record</option>}
              </select>
              <button type="button" className="btn size-9 px-0" aria-label={`Remove ${f.name}`} onClick={() => onChange(fields.filter((_, k) => k !== i), f.name)}>×</button>
              {f.type === 'ref' ? (
                <select className="field col-span-2" aria-label={`${f.name} links to`} value={f.arg} onChange={(e) => set(i, { arg: e.target.value })}>
                  {!others.includes(f.arg) && <option value={f.arg}>Choose a list</option>}
                  {others.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : hint && <input className="field col-span-2 font-mono" aria-label={`${f.name} settings`} placeholder={hint} value={f.arg} spellCheck={false} onChange={(e) => set(i, { arg: e.target.value })} />}
            </li>
          )
        })}
      </ul>
      <button type="button" className="btn mt-2" disabled={fields.length >= 60} onClick={add}>Add field</button>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { buildTable, parseGrid, type Align } from './table'

const grid = (rows: number, cols: number, old: string[][] = []) => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => old[r]?.[c] ?? ''))
const MAX_ROWS = 100
const MAX_COLS = 20

export function TableDialog({ open, onClose, onInsert }: { open: boolean; onClose: () => void; onInsert: (md: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [cells, setCells] = useState(() => grid(3, 3))
  const [align, setAlign] = useState<Align[]>(['', '', ''])
  const [note, setNote] = useState('')
  const rows = cells.length
  const cols = cells[0].length
  useEffect(() => {
    if (open) {
      setCells(grid(3, 3))
      setAlign(['', '', ''])
      setNote('')
      ref.current?.showModal()
    } else ref.current?.close()
  }, [open])
  const resize = (r: number, c: number, from = cells) => {
    setCells(grid(r, c, from))
    setAlign(Array.from({ length: c }, (_, i) => align[i] ?? ''))
  }
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="table-title" className="m-auto max-h-[90dvh] w-[min(52rem,94vw)] overflow-auto rounded-lg border border-line bg-panel p-5 text-ink backdrop:bg-black/60">
      <h2 id="table-title" className="text-xl font-bold">Make a table</h2>
      <p className="mt-1 text-sm text-soft">Type into the cells, or copy cells from a spreadsheet and paste them into the first one.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className="btn" disabled={cols >= MAX_COLS} onClick={() => resize(rows, cols + 1)}>Add column</button>
        <button type="button" className="btn" disabled={cols <= 1} onClick={() => resize(rows, cols - 1)}>Remove column</button>
        <button type="button" className="btn" disabled={rows >= MAX_ROWS} onClick={() => resize(rows + 1, cols)}>Add row</button>
        <button type="button" className="btn" disabled={rows <= 2} onClick={() => resize(rows - 1, cols)}>Remove row</button>
      </div>
      <div className="mt-4 max-h-[45dvh] overflow-auto">
        <table className="border-separate border-spacing-1">
          <thead>
            <tr>
              {align.map((a, c) => (
                <td key={c}>
                  <select className="field w-full min-w-28" aria-label={`Column ${c + 1} alignment`} value={a} onChange={(e) => setAlign(align.map((x, i) => (i === c ? (e.target.value as Align) : x)))}>
                    <option value="">Default</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                  </select>
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, r) => (
              <tr key={r}>
                {row.map((v, c) => (
                  <td key={c}>
                    <input
                      className={`field w-full min-w-28 ${r === 0 ? 'font-bold' : ''}`} value={v} placeholder={r === 0 ? `Heading ${c + 1}` : ''} aria-label={r === 0 ? `Heading ${c + 1}` : `Row ${r}, column ${c + 1}`}
                      onChange={(e) => setCells(cells.map((x, i) => (i === r ? x.map((y, k) => (k === c ? e.target.value : y)) : x)))}
                      onPaste={(e) => {
                        const got = parseGrid(e.clipboardData.getData('text/plain'))
                        if (!got) return
                        e.preventDefault()
                        const wide = Math.max(...got.map((x) => x.length)) + c
                        const tall = got.length + r
                        const next = grid(Math.min(MAX_ROWS, Math.max(rows, tall)), Math.min(MAX_COLS, Math.max(cols, wide)), cells)
                        got.forEach((line, i) => line.forEach((x, k) => next[r + i]?.[c + k] !== undefined && (next[r + i][c + k] = x)))
                        resize(next.length, next[0].length, next)
                        setNote(wide > MAX_COLS || tall > MAX_ROWS ? `Only the first ${MAX_ROWS} rows and ${MAX_COLS} columns fit here.` : '')
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p role="status" className="mt-3 text-sm">{note}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-main" onClick={() => onInsert(buildTable(cells, align))}>Insert table</button>
      </div>
    </dialog>
  )
}

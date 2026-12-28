/** The path a request takes: straight there and straight back. */
export function Wire({ host, state, status, ms }: { host: string; state: 'idle' | 'busy' | 'done' | 'failed'; status?: number; ms?: number }) {
  return (
    <div className="mb-6 grid grid-cols-[auto_1fr_auto] items-center gap-x-4 font-bold text-(--stage-ink) sm:gap-x-6">
      <span>You</span>
      <div className="relative" aria-hidden="true"><div className="wire" /><span className="packet" data-state={state} /></div>
      <span className="max-w-[45vw] truncate font-mono">{host || 'any API'}</span>
      <p className="col-span-3 mt-3 flex min-h-14 flex-wrap items-baseline gap-x-4 font-normal">
        {state === 'done' ? <><strong className="text-5xl font-extrabold tracking-tight">{status}</strong><span className="text-lg">back in {Math.round(ms!)} ms</span></>
          : <span className="text-lg">{state === 'busy' ? 'On its way…' : state === 'failed' ? 'Nothing came back. The reason is below.' : 'There is no server of ours in between, so your keys and data are only seen by the API you choose.'}</span>}
      </p>
    </div>
  )
}

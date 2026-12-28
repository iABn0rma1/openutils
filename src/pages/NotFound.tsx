import { Shell } from '../components/Layout'

export default function NotFound() {
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <h1 className="text-3xl font-extrabold">There is no page here</h1>
        <p className="mt-2 text-soft">The address may have changed. All the tools are on the home page.</p>
        <a href="/" className="btn btn-main mt-6">See all tools</a>
      </div>
    </Shell>
  )
}

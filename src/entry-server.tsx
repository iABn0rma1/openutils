import { renderToString } from 'react-dom/server'
import type { Route } from './routes'

export { notFound, routes } from './routes'
export { site, tools } from './site'

export async function render(route: Route) {
  const { default: Page } = await route.load()
  return renderToString(<Page view={route.view} />)
}

import type { ComponentType } from 'react'
import { site, tools, type ToolId } from './site'

export interface Route {
  path: string
  title: string
  description: string
  /** Source file, used to preload the page's script from the build manifest. */
  file: string
  load: () => Promise<{ default: ComponentType }>
}

const pages: Record<ToolId, Pick<Route, 'file' | 'load'>> = {
  json: { file: 'src/tools/json/Page.tsx', load: () => import('./tools/json/Page') },
  markdown: { file: 'src/tools/markdown/Page.tsx', load: () => import('./tools/markdown/Page') },
  prompt: { file: 'src/tools/prompt/Page.tsx', load: () => import('./tools/prompt/Page') },
  arch: { file: 'src/tools/arch/Page.tsx', load: () => import('./tools/arch/Page') },
  design: { file: 'src/tools/design/Page.tsx', load: () => import('./tools/design/Page') },
  github: { file: 'src/tools/github/Page.tsx', load: () => import('./tools/github/Page') },
  portfolio: { file: 'src/tools/portfolio/Page.tsx', load: () => import('./tools/portfolio/Page') },
  focus: { file: 'src/tools/focus/Page.tsx', load: () => import('./tools/focus/Page') },
  mock: { file: 'src/tools/mock/Page.tsx', load: () => import('./tools/mock/Page') },
  jwt: { file: 'src/tools/jwt/Page.tsx', load: () => import('./tools/jwt/Page') },
  regex: { file: 'src/tools/regex/Page.tsx', load: () => import('./tools/regex/Page') },
  cron: { file: 'src/tools/cron/Page.tsx', load: () => import('./tools/cron/Page') },
  sql: { file: 'src/tools/sql/Page.tsx', load: () => import('./tools/sql/Page') },
  api: { file: 'src/tools/api/Page.tsx', load: () => import('./tools/api/Page') },
}

export const routes: Route[] = [
  {
    path: '/',
    title: `${site.name}: free developer tools that run in your browser`,
    description:
      'Free, open-source tools for JSON, Markdown, AI prompts, architecture diagrams, design, mock APIs, GitHub profiles, portfolios, focus time, JWTs, regular expressions, cron, SQL and HTTP APIs. No account, no uploads.',
    file: 'src/pages/Home.tsx',
    load: () => import('./pages/Home'),
  },
  ...tools.map((t) => ({
    path: t.path,
    title: `${t.title} | ${site.name}`,
    description: t.description,
    ...pages[t.id],
  })),
]

export const notFound: Route = {
  path: '/404',
  title: `Page not found | ${site.name}`,
  description: 'This page does not exist.',
  file: 'src/pages/NotFound.tsx',
  load: () => import('./pages/NotFound'),
}

export function matchRoute(pathname: string): Route {
  const path = pathname.replace(/(.)\/+$/, '$1')
  return routes.find((r) => r.path === path) ?? notFound
}

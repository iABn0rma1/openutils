import '@fontsource-variable/schibsted-grotesk'
import '@fontsource/commit-mono/latin-400.css'
import '@fontsource/commit-mono/latin-700.css'
import './index.css'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { matchRoute } from './routes'

const root = document.getElementById('root')!
const route = matchRoute(location.pathname)

route.load().then(({ default: Page }) => {
  if (root.firstElementChild) hydrateRoot(root, <Page view={route.view} />)
  else {
    document.title = route.title
    createRoot(root).render(<Page view={route.view} />)
  }
})

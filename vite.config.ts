import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  build: {
    manifest: !isSsrBuild,
    target: 'es2022',
    // Fonts stay as files: the page's security policy does not allow data: fonts.
    assetsInlineLimit: 0,
  },
}))

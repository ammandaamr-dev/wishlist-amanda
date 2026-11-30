import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// BASE: "/" na raiz do domínio, ou "/nome-do-repo/" no GitHub Pages
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  build: { target: 'es2020' },
})

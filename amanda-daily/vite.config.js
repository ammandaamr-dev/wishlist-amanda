import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// BASE_PATH: "/" localmente; "/wishlist-amanda/daily/" no GitHub Pages
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  build: { target: 'es2020' },
})

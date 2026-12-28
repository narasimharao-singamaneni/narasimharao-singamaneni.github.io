import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Root deployment: this is a <username>.github.io repository, so assets
// resolve from '/' — no sub-path base needed.
export default defineConfig({
  base: '/',
  plugins: [react()],
})
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import cadLibrary from './tools/cad.mjs'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), cadLibrary()],
  css: { postcss: { plugins: [] } },
  build: { chunkSizeWarningLimit: 650 },
  server: {
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/library/**','**/.local-tools/**','**/*.step','**/*.stp']},
    watch:{ignored:['**/static/cad/**','**/library/**']}
  },
  publicDir: 'static',
})


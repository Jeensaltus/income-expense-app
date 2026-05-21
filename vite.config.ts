import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { localDbApiPlugin } from './vite-plugins/localDbApi'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] }),
    localDbApiPlugin(),
  ],
  server: {
    watch: {
      ignored: ['**/db.json']
    }
  }
})

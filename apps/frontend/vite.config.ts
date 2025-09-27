import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,      // <— позволяет доступ по IP (Network)
    port: 5173       // <— фиксированный порт
  }
})
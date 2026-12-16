import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // In development, any request starting with /api is forwarded to the Express server.
    proxy: { '/api': 'http://localhost:5000' },
  },
})

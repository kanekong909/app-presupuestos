import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// El frontend del cotizador. La API está en otro sitio (VITE_API_URL, ver .env.example).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
})

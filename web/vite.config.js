import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // "npm run dev:https" serves the app over https:// so phones on the same
    // Wi-Fi can use the camera scanner and GPS (Chrome blocks both on http://).
    // Phones show a "Not secure" warning once: tap Advanced -> Proceed.
    ...(mode === 'https' ? [basicSsl()] : []),
  ],
  server: {
    // Calls to /api go to the backend on port 3000. Phones then only need
    // to reach this one address (no separate backend port, no CORS issues).
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
    },
  },
}))

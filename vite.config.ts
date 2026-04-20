import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'serve-landing',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/unwound-smashing-glaucoma-copier/mosaic-enzara') {
            res.setHeader('Content-Type', 'text/html')
            res.end(fs.readFileSync(path.resolve(__dirname, 'public/landing.html'), 'utf-8'))
            return
          }
          if (req.url === '/') {
            res.writeHead(302, { Location: '/unwound-smashing-glaucoma-copier/mosaic-enzara' })
            res.end()
            return
          }
          next()
        })
      },
    },
  ],
})

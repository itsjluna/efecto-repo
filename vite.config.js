import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { localCmsPlugin } from './vite-local-cms.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SITE_URL = 'https://efecto-agency.com'

const ROUTE_SEO = [
  {
    route: 'photography',
    title: 'Efecto Photography | Editorial, Brand &amp; Event Photography',
    description: 'Visual studio with presence across the United States, Canada, and Mexico. Weddings, brand lifestyle, corporate events, editorial fashion, and product photography.',
    image: `${SITE_URL}/og-photography.jpg`,
    imageAlt: 'Efecto Photography. Light, form, and presence across the United States, Canada, and Mexico.',
  },
  {
    route: 'marketing',
    title: 'Efecto Digital &amp; Marketing | Brand Direction, Design &amp; Campaigns',
    description: 'Brand management, graphic design, social media, and digital campaigns built across the United States, Canada, and Mexico by Efecto Agency.',
    image: `${SITE_URL}/og-marketing.jpg`,
    imageAlt: 'Efecto Digital &amp; Marketing. Culture, signal, and direction.',
  },
  {
    route: 'portfolio',
    title: 'The Archive | Selected Works by Efecto Agency',
    description: 'Curated archive of digital platforms, brand campaigns, and photography crafted across the United States, Canada, and Mexico.',
    image: `${SITE_URL}/og-portfolio.jpg`,
    imageAlt: 'Efecto Agency. The Archive. Selected works in image, identity, and software.',
  },
  {
    route: 'weddings',
    title: 'Ethereal Memories | Wedding Photography by Efecto',
    description: 'Editorial wedding photography across the United States, Canada, and Mexico. Unscripted light, atmosphere, and lasting frames by Efecto.',
    image: `${SITE_URL}/og-weddings.jpg`,
    imageAlt: 'Ethereal Memories. Wedding photography by Efecto.',
  },
  {
    route: 'development',
    title: 'Efecto Dev &amp; Tech | Custom Software, Web &amp; Mobile Engineering',
    description: 'Custom software, web applications, mobile apps, and interface engineering built across the United States, Canada, and Mexico by Efecto Agency.',
    image: `${SITE_URL}/og-development.jpg`,
    imageAlt: 'Efecto Dev &amp; Tech. Software, interfaces, and systems.',
  },
]

function routeSeoPrerenderPlugin() {
  return {
    name: 'efecto-route-seo-prerender',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist')
      const baseHtmlPath = path.join(distDir, 'index.html')
      if (!fs.existsSync(baseHtmlPath)) return

      const baseHtml = fs.readFileSync(baseHtmlPath, 'utf-8')

      for (const item of ROUTE_SEO) {
        const url = `${SITE_URL}/${item.route}`
        let html = baseHtml
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${item.title}</title>`)
          .replace(/(<meta name="title" content=")[^"]*(")/, `$1${item.title}$2`)
          .replace(/(<meta name="description" content=")[^"]*(")/, `$1${item.description}$2`)
          .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<link rel="alternate" hreflang="x-default" href=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<link rel="alternate" hreflang="en" href=")[^"]*(")/, `$1${url}?lang=en$2`)
          .replace(/(<link rel="alternate" hreflang="en-US" href=")[^"]*(")/, `$1${url}?lang=en$2`)
          .replace(/(<link rel="alternate" hreflang="en-CA" href=")[^"]*(")/, `$1${url}?lang=en$2`)
          .replace(/(<link rel="alternate" hreflang="es" href=")[^"]*(")/, `$1${url}?lang=es$2`)
          .replace(/(<link rel="alternate" hreflang="es-MX" href=")[^"]*(")/, `$1${url}?lang=es$2`)
          .replace(/(<link rel="alternate" hreflang="fr" href=")[^"]*(")/, `$1${url}?lang=fr$2`)
          .replace(/(<link rel="alternate" hreflang="fr-CA" href=")[^"]*(")/, `$1${url}?lang=fr$2`)
          .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${item.title}$2`)
          .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${item.description}$2`)
          .replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${item.image}$2`)
          .replace(/(<meta property="og:image:secure_url" content=")[^"]*(")/, `$1${item.image}$2`)
          .replace(/(<meta property="og:image:alt" content=")[^"]*(")/, `$1${item.imageAlt}$2`)
          .replace(/(<meta name="twitter:url" content=")[^"]*(")/, `$1${url}$2`)
          .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${item.title}$2`)
          .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${item.description}$2`)
          .replace(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${item.image}$2`)
          .replace(/(<meta name="twitter:image:alt" content=")[^"]*(")/, `$1${item.imageAlt}$2`)

        const routeDir = path.join(distDir, item.route)
        fs.mkdirSync(routeDir, { recursive: true })
        fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf-8')
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), localCmsPlugin(__dirname), routeSeoPrerenderPlugin()],
})

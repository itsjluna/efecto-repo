import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SITE_URL = 'https://efecto-agency.com'

const ROUTE_SEO = [
  {
    route: 'photography',
    title: 'Efecto Photography | Editorial, Brand &amp; Event Photography Across North America',
    description: 'Elevating visual narratives across the United States, Canada, and Mexico. Luxury weddings, corporate events, brand lifestyle shoots, editorial fashion, and product photography.',
    image: `${SITE_URL}/og-photography.jpg`,
    imageAlt: 'Efecto Photography — Elevating Visual Narratives across the US, Canada, and Mexico.',
  },
  {
    route: 'marketing',
    title: 'Efecto Digital &amp; Marketing | Brand Management, Web &amp; Software Dev',
    description: 'Driving digital excellence across the United States, Canada, and Mexico. Holistic brand management, scalable web &amp; mobile development, graphic design, and SEO campaigns.',
    image: `${SITE_URL}/og-marketing.jpg`,
    imageAlt: 'Efecto Digital &amp; Marketing — Driving Digital Excellence across North America.',
  },
  {
    route: 'portfolio',
    title: 'The Archive | Efecto Agency Curated Portfolio &amp; Collaborations',
    description: 'Explore Efecto Agency’s curated archive of digital platforms, global brand campaigns, and striking visual narratives crafted across the US, Canada, and Mexico.',
    image: `${SITE_URL}/og-portfolio.jpg`,
    imageAlt: 'Efecto Agency — The Archive. Curated Collaborations across North America.',
  },
  {
    route: 'weddings',
    title: 'Ethereal Memories | Luxury Wedding Photography by Efecto',
    description: 'Avant-garde wedding photography capturing light, emotion, and your visual legacy across the United States, Canada, and Mexico. Reserve your wedding date with Efecto.',
    image: `${SITE_URL}/og-weddings.jpg`,
    imageAlt: 'Ethereal Memories — Wedding Photography by Efecto across North America.',
  },
  {
    route: 'development',
    title: 'Efecto Development | Custom Software, Web &amp; Mobile Engineering',
    description: 'Elite web platforms, mobile applications, and custom software architecture built across the United States, Canada, and Mexico by Efecto Agency.',
    image: `${SITE_URL}/og-development.jpg`,
    imageAlt: 'Efecto Development — Custom Software &amp; Web Engineering across North America.',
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
  plugins: [react(), routeSeoPrerenderPlugin()],
})

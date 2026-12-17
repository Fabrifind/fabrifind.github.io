import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { assetUrl } from './assetUrl'
import { seedDemo } from './profile/store'
import { readDemoParam } from './saved/tracking'
import './styles/tokens.css'
import './styles/fonts.css'
import './styles/global.css'

// One-time move of anything saved under the old brand name (Evoura) to the Fabrifind keys.
try {
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith('evoura')) continue
    const next = 'fabrifind' + k.slice('evoura'.length)
    if (localStorage.getItem(next) == null) localStorage.setItem(next, localStorage.getItem(k)!)
    localStorage.removeItem(k)
  }
} catch {
  /* storage unavailable */
}

// the demo account's example projects, sample requests and posts (once per browser)
seedDemo()
// ?demo=1 shows "Next step (demo)" on sample tracking; ?demo=0 hides it
readDemoParam()

// The single-file build writes the icon links as ./favicon.ico, which a deep route
// (/material/linen) would look for in the wrong folder: point them at the site's base.
document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((l) => {
  const file = l.getAttribute('href')?.split('/').pop()
  if (file) l.href = assetUrl(file)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

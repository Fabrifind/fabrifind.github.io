/**
 * The address of a file in public/ (photos, the try-on model, the curtain),
 * correct on every route: /material/linen/sellers looks in the same place as /.
 *
 *   assetUrl('materials/linen_hero.jpg')
 *
 * On a server the files sit under the site's base (VITE_SITE_BASE from
 * vite.config.ts: '/' or e.g. '/fabrifind/' on GitHub Pages). Not BASE_URL: the
 * single-file build pins that to './', which is relative to the current route.
 * Opened from disk (file://) the page is always index.html, so they sit right
 * next to it.
 */
const root = window.location.protocol === 'file:' ? './' : import.meta.env.VITE_SITE_BASE

export const assetUrl = (path: string) => root + path.replace(/^\.?\//, '')

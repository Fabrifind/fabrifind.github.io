// The last thing searched on Results, kept for this browser tab so other pages
// (Compare's "Fabrifind's pick") know what the person is making.

const KEY = 'mf-last-search'

export function rememberSearch(text: string) {
  try {
    if (text.trim()) window.sessionStorage.setItem(KEY, text.trim())
  } catch {
    /* storage off: the pick falls back to priorities only */
  }
}

export function lastSearch(): string | null {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

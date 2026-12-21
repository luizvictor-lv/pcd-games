const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL as string | undefined) || 'https://luizvictor-lv.github.io/pcd-games/'

export function inviteLink(code: string): string {
  return `${PUBLIC_URL.replace(/\/?$/, '/')}?sala=${code}`
}

/** Código vindo do link (?sala=ABCDE), se houver. */
export function codeFromUrl(): string | null {
  try {
    const c = new URLSearchParams(window.location.search).get('sala')
    const v = c?.toUpperCase().replace(/[^A-Z0-9]/g, '') ?? ''
    return v.length === 5 ? v : null
  } catch {
    return null
  }
}

/** Tira o ?sala= da barra de endereço depois de usar. */
export function clearCodeFromUrl() {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('sala')) return
    url.searchParams.delete('sala')
    window.history.replaceState(null, '', url.toString())
  } catch {
    /* ignora */
  }
}

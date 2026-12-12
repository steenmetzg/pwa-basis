// Inloggen bij Google (Google Identity Services), uit Lijstjes. Alleen wat de backup in Google Drive nodig heeft.

export class GoogleFout extends Error {
  status: number
  constructor(status: number) {
    super(`Google gaf ${status}`)
    this.status = status
  }
}

export interface TokenResponse {
  access_token?: string
  expires_in?: number | string
  error?: string
}

export interface TokenClient {
  callback: (r: TokenResponse) => void
  error_callback?: (e: unknown) => void
  requestAccessToken: (o?: { prompt?: string }) => void
}

interface GoogleGis {
  accounts: {
    oauth2: {
      initTokenClient: (o: {
        client_id: string
        scope: string
        callback: (r: TokenResponse) => void
        error_callback?: (e: unknown) => void
      }) => TokenClient
      revoke: (token: string, done?: () => void) => void
    }
  }
}

let gisLaden: Promise<void> | null = null

export function gis(): GoogleGis | undefined {
  return (window as unknown as { google?: GoogleGis }).google
}

/** Laadt het script van Google vooraf, zodat inloggen meteen kan bij een tik (anders houdt de browser het tegen). */
export function laadGoogle(): Promise<void> {
  gisLaden ??= new Promise<void>((resolve, reject) => {
    if (gis()?.accounts?.oauth2) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      gisLaden = null
      reject(new Error('script niet geladen'))
    }
    document.head.appendChild(s)
  })
  return gisLaden
}

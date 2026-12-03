
interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_CAPTCHA_MODE?: 'local' | 'turnstile'
  readonly VITE_TURNSTILE_SITE_KEY?: string
  readonly DEV: boolean
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_GOOGLE_MAPS_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/**
 * =====================================================
 * CONTROLAT - PLATFORM INTELLIGENCE
 * Selector de Entorno: Play Store/PWA vs Web
 * =====================================================
 */

export type PlatformEnv = 'PLAY_STORE' | 'WEB'

const ENV_PLATFORM = import.meta.env.VITE_APP_PLATFORM as string | undefined

const PLATFORM_CACHE_KEY = 'controlat_platform_v1'
const SESSION_TWA_HINT = 'controlat_shell_twa_hint'

function readCachedPlatform(): PlatformEnv | null {
    if (typeof window === 'undefined') return null
    try {
        const v = localStorage.getItem(PLATFORM_CACHE_KEY)
        if (v === 'PLAY_STORE' || v === 'WEB') return v
    } catch { /* ignore */ }
    return null
}

function cachePlatform(platform: PlatformEnv): void {
    try {
        localStorage.setItem(PLATFORM_CACHE_KEY, platform)
    } catch { /* ignore */ }
}

function persistTwaHint(): void {
    try {
        sessionStorage.setItem(SESSION_TWA_HINT, '1')
    } catch {
        /* ignore */
    }
}

function hasTwaHint(): boolean {
    try {
        return sessionStorage.getItem(SESSION_TWA_HINT) === '1'
    } catch {
        return false
    }
}

// Overrides de plataforma removidos por seguridad:
// el usuario no debe poder manipular "PLAY_STORE" vs "WEB".

/**
 * Detecta la plataforma de ejecución con Blindaje Nuclear.
 */
export function getPlatform(): PlatformEnv {
    if (typeof window === 'undefined') return 'WEB'
    
    // 1. Variable de entorno (Build-time)
    if (ENV_PLATFORM === 'PLAY_STORE') return 'PLAY_STORE'
    if (ENV_PLATFORM === 'WEB') return 'WEB'

    // 2. Señal de sesión TWA (sobrevive navegación interna en el mismo launch)
    if (hasTwaHint()) {
        cachePlatform('PLAY_STORE')
        return 'PLAY_STORE'
    }

    // 3. Stickiness (Caché previa persistente)
    const cached = readCachedPlatform()
    if (cached === 'PLAY_STORE') return 'PLAY_STORE'

    // 4. Detección Activa de Señales (Heurística)
    const ua = window.navigator.userAgent || ''
    const referrer = document.referrer || ''
    
    // Señal TWA (Referrer del paquete Android)
    const isTWA = referrer.includes('android-app://') || (window as any).nativeAndroid === true
    if (isTWA) persistTwaHint()
    
    // Señal PWA (Modo de visualización)
    const mqStandalone = window.matchMedia('(display-mode: standalone)').matches
    const mqFullscreen = window.matchMedia('(display-mode: fullscreen)').matches
    const mqMinimalUi = window.matchMedia('(display-mode: minimal-ui)').matches
    const navStandalone = (window.navigator as any).standalone === true || (window as any).navigator?.standalone === true

    // Señales de WebView / TWA específicas
    // isWebView: Detecta si estamos dentro de un componente Android WebView (común en TWA mal configuradas o apps nativas)
    const isWebView = /wv|Version\/[\d.]+/i.test(ua) && /Android/i.test(ua)
    
    // Señal de iOS PWA (Sin Safari en el UA durante standalone)
    const isIOSStandalone = /iPhone|iPad|iPod/i.test(ua) && !(/Safari/i.test(ua))

    // Señal de Historial: Cuando una TWA se abre por primera vez, el historial suele tener longitud 1
    // y no hay un sitio web previo (referrer vacío o de la propia app).
    const isPossibleColdStartTWA = window.history.length === 1 && (isTWA || mqStandalone || isWebView)

    const isAppEnvironment = isTWA || mqStandalone || mqFullscreen || mqMinimalUi || navStandalone || isWebView || isIOSStandalone || isPossibleColdStartTWA

    if (isAppEnvironment) {
        cachePlatform('PLAY_STORE')
        return 'PLAY_STORE'
    }

    return 'WEB'
}

/** Indica si podemos mostrar UI de venta (candados, precios, botones) */
export function canShowUpgradeUI(platform: PlatformEnv): boolean {
    return platform === 'WEB'
}

export const WEB_PORTAL_URL = 'https://controla-t.vercel.app'

export function generateSessionHandoffUrl(accessToken?: string, refreshToken?: string, target: string = '/profile'): string {
    if (!accessToken || !refreshToken) return `${WEB_PORTAL_URL}${target}`
    return `${WEB_PORTAL_URL}/auth/bridge#at=${accessToken}&rt=${refreshToken}&target=${encodeURIComponent(target)}`
}

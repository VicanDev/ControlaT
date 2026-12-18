/**
 * Entorno “app-like”: PWA instalada o Android TWA.
 * Usado junto con VITE_NEXT_UI=1 para activar NextMobileShell y rutas *Next.
 *
 * Notas:
 * - TWA en arranque en frío a menudo NO expone document.referrer (android-app://);
 *   muchos TWAs usan display-mode fullscreen → lo combinamos con puntero táctil.
 * - Chrome móvil en pestaña normal NO es PWA.
 */
const SESSION_TWA_HINT = 'controlat_shell_twa_hint'

function persistTwaHint() {
    try {
        sessionStorage.setItem(SESSION_TWA_HINT, '1')
    } catch {
        /* private mode / blocked */
    }
}

function hasTwaSessionHint(): boolean {
    try {
        return sessionStorage.getItem(SESSION_TWA_HINT) === '1'
    } catch {
        return false
    }
}

function isLikelyTouchDevice(): boolean {
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
}

export function isPwaOrTwaClient(): boolean {
    if (typeof window === 'undefined') return false

    if (hasTwaSessionHint()) {
        return true
    }

    // Transición desde el shell de Play (cuando el navegador sí envía referrer)
    if (document.referrer.includes('android-app://')) {
        persistTwaHint()
        return true
    }

    // PWA instalada (Chrome, muchos Android/iOS)
    if (window.matchMedia('(display-mode: standalone)').matches) {
        return true
    }

    // TWA y PWAs a pantalla completa: evitar activar en escritorio con F11 (sin táctil)
    const fullscreen = window.matchMedia('(display-mode: fullscreen)').matches
    if (fullscreen && isLikelyTouchDevice()) {
        return true
    }

    return false
}

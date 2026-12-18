/**
 * Detección de dispositivo iOS (iPhone, iPad, iPod).
 * Usado para aplicar mitigaciones de rendimiento (Safari/WebKit bloquea el hilo con localStorage sync, etc.).
 */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as Window & { MSStream?: boolean }).MSStream
}

export function isAndroid(): boolean {
  if (typeof navigator === 'undefined') return false
  return /Android/i.test(navigator.userAgent)
}

/**
 * Móvil (iOS + Android + algunos UA que reportan "Mobile").
 * Usado para evitar mitigaciones que puedan bloquear el hilo principal
 * en navegadores WebKit/Chromium móviles.
 */
export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return isIOS() || isAndroid() || /Mobile/i.test(ua)
}

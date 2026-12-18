/**
 * Hook para detectar dispositivos que se benefician de animaciones reducidas.
 * - prefers-reduced-motion: usuario o sistema solicita menos animación
 * - deviceMemory < 4: dispositivos con poca RAM (Chrome)
 * - PWA/móvil: más probable que sea dispositivo limitado
 */
import { useState, useEffect } from 'react'

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (mq) {
      setReduced(mq.matches)
      const handler = () => setReduced(mq.matches)
      mq.addEventListener('change', handler)
      return () => mq.removeEventListener('change', handler)
    }
    return undefined
  }, [])

  return reduced
}

export function useIsLowPowerDevice(): boolean {
  const [lowPower, setLowPower] = useState(false)

  useEffect(() => {
    // deviceMemory: 2 = 2GB, 4 = 4GB, 8 = 8GB (Chrome/Android)
    const mem = (navigator as { deviceMemory?: number }).deviceMemory
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches
    const isTWA = document.referrer.includes('android-app://')

    setLowPower(
      (typeof mem === 'number' && mem < 4) ||
      (isStandalone && typeof mem === 'number' && mem < 8) ||
      isTWA
    )
  }, [])

  return lowPower
}

/** true = desactivar animaciones en Recharts para mejor rendimiento */
export function useChartAnimationsDisabled(): boolean {
  const prefersReduced = usePrefersReducedMotion()
  const lowPower = useIsLowPowerDevice()
  return prefersReduced || lowPower
}

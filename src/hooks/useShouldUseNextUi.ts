import { useEffect, useState } from 'react'
import { isPwaOrTwaClient } from '../utils/isPwaOrTwaClient'

function computeUseNextUi(): boolean {
  // Kill switch
  if (import.meta.env.VITE_NEXT_UI === '0') return false
  
  // Activar el shell App (NextUI) SOLO si es una PWA/TWA instalada.
  // Un navegador móvil normal (Safari, Chrome, Edge en el celular) NO activa esto.
  // La distinción entre layout móvil y desktop dentro del shell se hace por tamaño de pantalla
  // en UnifiedNextShell (isMobile), que es correcto y no cambia.
  const isPwa = isPwaOrTwaClient()
  
  return isPwa
}

/**
 * Activa rutas *Next y shell móvil cuando:
 * PWA/TWA instalada.
 */
export function useShouldUseNextUi(): boolean {
  const [value, setValue] = useState(() => computeUseNextUi())

  useEffect(() => {
    // Re-evaluar tras el mount (por si display-mode no estaba listo en el primer render)
    setValue(computeUseNextUi())
    // No necesitamos listeners de resize: el valor solo cambia si el usuario
    // instala/desinstala la PWA (un evento de display-mode change)
    const mq = window.matchMedia('(display-mode: standalone)')
    const onChange = () => setValue(computeUseNextUi())
    try { mq.addEventListener('change', onChange) }
    catch { mq.addListener(onChange) }
    return () => {
      try { mq.removeEventListener('change', onChange) }
      catch { mq.removeListener(onChange) }
    }
  }, [])

  return value
}


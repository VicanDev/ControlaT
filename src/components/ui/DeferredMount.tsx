/**
 * Monta el contenido después del primer paint para evitar bloquear la UI.
 * Usa requestIdleCallback cuando está disponible.
 */
import { useState, useEffect, type ReactNode } from 'react'

interface DeferredMountProps {
  children: ReactNode
  /** ms máximos de espera antes de montar de todas formas */
  timeout?: number
  /** Componente placeholder mientras se difiere */
  fallback?: ReactNode
}

export function DeferredMount({ children, timeout = 500, fallback }: DeferredMountProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const run = () => setMounted(true)
    if (typeof requestIdleCallback !== 'undefined') {
      requestIdleCallback(run, { timeout })
    } else {
      setTimeout(run, 0)
    }
  }, [timeout])

  if (!mounted) {
    return fallback ?? <div className="h-24 animate-pulse rounded-2xl bg-gray-100 dark:bg-slate-800/60" />
  }

  return <>{children}</>
}

// =====================================================
// Mobile Responsive Utilities
// Helpers para optimización mobile
// =====================================================

import { useEffect, useState } from 'react'

/**
 * Hook para detectar si es mobile
 */
export function useIsMobile() {
    const [isMobile, setIsMobile] = useState(false)

    useEffect(() => {
        const checkMobile = () => {
            setIsMobile(window.innerWidth < 768)
        }

        checkMobile()
        window.addEventListener('resize', checkMobile)
        return () => window.removeEventListener('resize', checkMobile)
    }, [])

    return isMobile
}

/**
 * Hook para detectar tamaño de viewport (resize con debounce ligero).
 */
export function useViewportSize() {
    const [size, setSize] = useState(() =>
        typeof window !== 'undefined'
            ? { width: window.innerWidth, height: window.innerHeight }
            : { width: 0, height: 0 },
    )

    useEffect(() => {
        let t: ReturnType<typeof setTimeout> | undefined
        const handleResize = () => {
            if (t) clearTimeout(t)
            t = setTimeout(() => {
                setSize({
                    width: window.innerWidth,
                    height: window.innerHeight,
                })
            }, 120)
        }

        window.addEventListener('resize', handleResize)
        return () => {
            if (t) clearTimeout(t)
            window.removeEventListener('resize', handleResize)
        }
    }, [])

    return size
}

/**
 * Detect if user prefers reduced motion
 */
export function usePrefersReducedMotion() {
    const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

    useEffect(() => {
        const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
        setPrefersReducedMotion(mediaQuery.matches)

        const handleChange = () => {
            setPrefersReducedMotion(mediaQuery.matches)
        }

        mediaQuery.addEventListener('change', handleChange)
        return () => mediaQuery.removeEventListener('change', handleChange)
    }, [])

    return prefersReducedMotion
}

/**
 * Responsive breakpoints
 */
export const breakpoints = {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    '2xl': 1536
} as const

/**
 * Breakpoint estable: usa matchMedia, no resize continuo (evita bucles en móvil al mutar layout).
 */
export function useBreakpoint(breakpoint: keyof typeof breakpoints) {
    const min = breakpoints[breakpoint]
    const query = `(min-width: ${min}px)`

    const [matches, setMatches] = useState(() => {
        if (typeof window === 'undefined') return false
        return window.matchMedia(query).matches
    })

    useEffect(() => {
        if (typeof window === 'undefined') return
        const mq = window.matchMedia(query)
        const sync = () => setMatches(mq.matches)
        sync()
        mq.addEventListener('change', sync)
        return () => mq.removeEventListener('change', sync)
    }, [query])

    return matches
}

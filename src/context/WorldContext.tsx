import { createContext, useContext, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export type WorldMode = 'personal' | 'joint'

type WorldContextValue = {
    mode: WorldMode
    /** Navega al mismo path pero en otro mundo (prefijo /joint) */
    setMode: (mode: WorldMode) => void
    /** Path sin prefijo /joint (si aplica) */
    basePath: string
    /** Helper: aplica prefijo /joint según modo */
    toWorldPath: (path: string) => string
}

const WorldContext = createContext<WorldContextValue | null>(null)

function stripJointPrefix(pathname: string): string {
    if (pathname === '/joint') return '/vista-general'
    if (pathname.startsWith('/joint/')) return pathname.slice('/joint'.length)
    return pathname
}

function addJointPrefix(basePath: string): string {
    const p = basePath.startsWith('/') ? basePath : `/${basePath}`
    return `/joint${p === '/' ? '/vista-general' : p}`
}

export function WorldProvider({ children }: { children: React.ReactNode }) {
    const location = useLocation()
    const navigate = useNavigate()

    const mode: WorldMode = location.pathname === '/joint' || location.pathname.startsWith('/joint/') ? 'joint' : 'personal'
    const basePath = useMemo(() => stripJointPrefix(location.pathname), [location.pathname])

    const value = useMemo<WorldContextValue>(() => {
        return {
            mode,
            basePath,
            toWorldPath: (path: string) => {
                const p = path.startsWith('/') ? path : `/${path}`
                return mode === 'joint' ? addJointPrefix(p) : p
            },
            setMode: (next) => {
                if (next === mode) return
                const target = next === 'joint' ? addJointPrefix(basePath) : basePath
                navigate(target, { replace: false })
            },
        }
    }, [basePath, mode, navigate])

    return <WorldContext.Provider value={value}>{children}</WorldContext.Provider>
}

export function useWorld() {
    const ctx = useContext(WorldContext)
    if (!ctx) throw new Error('useWorld debe usarse dentro de WorldProvider')
    return ctx
}


import { createContext, useContext, useEffect, useState } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '../services/supabase'
import { useQueryClient } from '@tanstack/react-query'
import { isIOS } from '../utils/device'

interface AuthContextType {
    user: User | null
    session: Session | null
    loading: boolean
    signOut: () => Promise<void>
    refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [session, setSession] = useState<Session | null>(null)
    const [loading, setLoading] = useState(true)
    const queryClient = useQueryClient()

    useEffect(() => {
        // Check active sessions and sets the user
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session)
            setUser(session?.user ?? null)
            setLoading(false)
        }).catch((err) => {
            console.error("Auth session fetch error:", err)
            setLoading(false)
        })

        // Listen for changes on auth state (sign in, sign out, etc.)
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session)
            setUser(session?.user ?? null)
            setLoading(false)
        })

        return () => subscription.unsubscribe()
    }, [])

    const signOut = async () => {
        queryClient.cancelQueries()

        // En iOS evitamos bloquear el hilo: clear + localStorage en el siguiente tick
        const clearLocalState = () => {
            queryClient.clear()
            try {
                localStorage.removeItem('CONTROLAT_OFFLINE_CACHE')
            } catch {
                // Ignorar fallos de localStorage (ej. privado en iOS)
            }
        }
        if (isIOS()) {
            setTimeout(clearLocalState, 0)
        } else {
            clearLocalState()
        }

        const signOutTimeoutMs = isIOS() ? 2000 : 4000
        const signOutPromise = supabase.auth.signOut()
        const timeoutPromise = new Promise<void>((resolve) =>
            setTimeout(() => {
                console.warn(`[signOut] Timed out after ${signOutTimeoutMs}ms — forcing local sign-out`)
                resolve()
            }, signOutTimeoutMs)
        )

        try {
            await Promise.race([signOutPromise, timeoutPromise])
        } catch (err) {
            console.warn('[signOut] Network error during sign-out:', err)
        }
        
        // Wipe entirely JS memory and force the SPA to completely reset its state and navigation
        if (!isIOS()) {
            window.location.reload()
        }
    }

    const refreshUser = async () => {
        try {
            const { data } = await supabase.auth.getUser()
            if (data?.user) {
                setUser(data.user)
            }
        } catch (err) {
            console.error('Error refreshing auth user:', err)
        }
    }

    const value = {
        session,
        user,
        loading,
        signOut,
        refreshUser,
    }

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
    const context = useContext(AuthContext)
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider')
    }
    return context
}

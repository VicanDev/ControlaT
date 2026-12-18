import { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from '../services/supabase'
import type { Profile } from '../types'
import { toast } from 'react-hot-toast'
import { endOfDay, isPast } from 'date-fns'
import { isIOS } from '../utils/device'

interface ProfileContextType {
    profile: Profile | null
    loading: boolean
    isPremium: boolean
    isAdmin: boolean
    isInherited: boolean
    isExpertMode: boolean
    toggleExpertMode: (enabled: boolean) => Promise<void>
    upgradeToPremium: () => Promise<void>
    refreshProfile: (overrideData?: Partial<Profile>) => Promise<void>
    updateProfile: (updates: Partial<Profile>) => Promise<void>
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined)

export function ProfileProvider({ children }: { children: React.ReactNode }) {
    const { user, loading: authLoading } = useAuth()
    const [profile, setProfile] = useState<Profile | null>(null)
    const [loading, setLoading] = useState(true)

    // Refresh profile when app gains focus (ej. usuario paga en Web y vuelve a la app)
    // En iOS PWA: NO hacer refresh al volver — causa cuelgue conocido (WebKit bug 211018).
    // En Android/desktop: intervalo mínimo de 60s para evitar múltiples fetches apilados
    // cuando la tab cambia de visibilidad varias veces seguidas.
    useEffect(() => {
        if (!user) return
        if (isIOS()) return // Skip visibility refresh on iOS PWA
        let lastLoad = 0
        const MIN_INTERVAL_MS = 60_000 // 60 segundos entre refrescos de perfil
        let debounceId: ReturnType<typeof setTimeout> | null = null
        const onVisibilityChange = () => {
            if (document.visibilityState !== 'visible') return
            const now = Date.now()
            if (now - lastLoad < MIN_INTERVAL_MS) return // Ya se cargó hace poco
            if (debounceId) clearTimeout(debounceId)
            debounceId = setTimeout(() => {
                debounceId = null
                lastLoad = Date.now()
                loadProfile(user.id)
            }, 500)
        }
        document.addEventListener('visibilitychange', onVisibilityChange)
        return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange)
            if (debounceId) clearTimeout(debounceId)
        }
    }, [user])

    useEffect(() => {
        if (authLoading) {
            setLoading(true)
            return
        }

        if (user) {
            // 1. Optimistic Cache Load with Version Check
            const CACHE_VERSION = '2' // Increment when breaking changes occur (like currency migration)
            const cachedKey = `profile_cache_${user.id}`
            const versionKey = `profile_cache_version_${user.id}`
            const cached = localStorage.getItem(cachedKey)
            const cachedVersion = localStorage.getItem(versionKey)

            // Only use cache if version matches
            if (cached && cachedVersion === CACHE_VERSION) {
                try {
                    const parsed = JSON.parse(cached)
                    setProfile(parsed)
                    setLoading(false) // Ready immediately!
                } catch (e) {
                    console.error("Cache parsing error", e)
                    // Invalid cache, clear it
                    localStorage.removeItem(cachedKey)
                    localStorage.removeItem(versionKey)
                }
            } else if (cachedVersion !== CACHE_VERSION) {
                // Version mismatch, clear old cache
                localStorage.removeItem(cachedKey)
                localStorage.removeItem(versionKey)
            }

            // 2. Network Fetch (Source of Truth)
            loadProfile(user.id)
        } else {
            setProfile(null)
            setLoading(false)
        }
    }, [user, authLoading])

    // 3. Listener para eventos locales inmediatos (cuando se guarda en esta misma ventana)
    useEffect(() => {
        const handleProfileEvent = (e: Event) => {
            const customEvent = e as CustomEvent<Partial<Profile>>
            if (customEvent.detail) {
                setProfile(prev => {
                    const next = prev ? { ...prev, ...customEvent.detail } : (customEvent.detail as Profile)
                    if (user) {
                        try {
                            localStorage.setItem(`profile_cache_${user.id}`, JSON.stringify(next))
                        } catch {}
                    }
                    return next
                })
            }
        }
        window.addEventListener('controlat-profile-changed', handleProfileEvent)
        return () => window.removeEventListener('controlat-profile-changed', handleProfileEvent)
    }, [user])

    // 4. Supabase Realtime: Sincronización instantánea ante cambios desde Android u otra pestaña
    useEffect(() => {
        if (!user) return

        const channel = supabase
            .channel(`profile_realtime_sync_${user.id}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'profiles',
                    filter: `id=eq.${user.id}`
                },
                (payload) => {
                    if (payload.new && typeof payload.new === 'object') {
                        setProfile(prev => {
                            const next = { ...(prev || {}), ...payload.new } as Profile
                            try {
                                localStorage.setItem(`profile_cache_${user.id}`, JSON.stringify(next))
                            } catch {}
                            return next
                        })
                    }
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [user])

    const loadProfile = async (userId: string) => {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle()

            if (error) throw error
            if (!data) return

            // Auto-sync Google OAuth avatar & name if missing in profiles table
            const meta = user?.user_metadata
            const authAvatar = (meta?.avatar_url || meta?.picture) as string | undefined
            const authName = (meta?.full_name || meta?.name) as string | undefined

            const updates: Partial<Profile> = {}
            if (!data.avatar_url && authAvatar) {
                updates.avatar_url = authAvatar
            }
            if (!data.full_name && authName) {
                updates.full_name = authName
            }
            if (Object.keys(updates).length > 0) {
                supabase.from('profiles').update(updates).eq('id', userId).then()
                Object.assign(data, updates)
            }

            // Update State & Cache with Version
            const CACHE_VERSION = '2' // Must match version in useEffect
            const localExpert = localStorage.getItem(`expert_mode_${userId}`)
            const effectiveExpert = localExpert !== null ? localExpert === 'true' : (data.is_expert_mode === true)
            const mergedData = { ...data, is_expert_mode: effectiveExpert }
            setProfile(mergedData)
            localStorage.setItem(`profile_cache_${userId}`, JSON.stringify(mergedData))
            localStorage.setItem(`profile_cache_version_${userId}`, CACHE_VERSION)
        } catch (error) {
            console.error('Error loading profile:', error)
        } finally {
            setLoading(false)
        }
    }

    const upgradeToPremium = async () => {
        if (!user) return

        // Redirect to WhatsApp Business for manual payment
        // Using direct WhatsApp link for reliability across devices
        const mobileUrl = `https://wa.me/51977908954?text=Hola!%20Me%20interesa%20activar%20Premium%20en%20ControlaT`

        window.open(mobileUrl, '_blank')
        toast.loading('Redirigiendo a WhatsApp para coordinar el pago...', { duration: 3000 })
    }


    // Admin status comes exclusively from the database (profile.is_admin).
    // No emails are hardcoded in the bundle to avoid information disclosure (OWASP A01).
    const isAdminUser = profile?.is_admin === true

    // 3. CHECK INHERITED PREMIUM STATUS (Joint Account - Bidireccional)
    const [inheritedPremium, setInheritedPremium] = useState(false)

    useEffect(() => {
        if (!user) return

        const checkControlaTodoProfile = (p: any): boolean => {
            if (!p) return false
            const isControlaTodo = 
                p.is_admin === true ||
                p.plan_type === 'ETERNO' ||
                p.subscription_tier === 'controlatodo' ||
                p.plan_tier === 'controlatodo'

            if (isControlaTodo && (p.is_premium || p.is_admin || p.plan_type === 'ETERNO')) {
                const expiry = p.subscription_end_date ? endOfDay(new Date(p.subscription_end_date)) : null
                return !expiry || !isPast(expiry)
            }
            return false
        }

        // Dynamic import to avoid circular dependencies
        import('../services/accountMembers').then(async ({ accountMembersService }) => {
            try {
                // 1. Verificar si soy miembro y mi dueño tiene ControlaTodo
                const memberships = await accountMembersService.getMyMemberships(user.id)
                if (memberships && memberships.length > 0) {
                    const owner = memberships[0].owner_profile as any
                    if (checkControlaTodoProfile(owner)) {
                        setInheritedPremium(true)
                        return
                    }
                }

                // 2. Verificar si soy el creador de la alianza y mi pareja (miembro activo) tiene ControlaTodo
                const members = await accountMembersService.getAccountMembers(user.id)
                if (members && members.length > 0) {
                    const activePartner = members.find(m => m.status === 'active')?.member_profile as any
                    if (checkControlaTodoProfile(activePartner)) {
                        setInheritedPremium(true)
                        return
                    }
                }

                setInheritedPremium(false)
            } catch (err) {
                console.error('Error checking joint premium inheritance:', err)
                setInheritedPremium(false)
            }
        })
    }, [user, profile])

    const ownPremiumValid = (() => {
        if (!profile?.is_premium) return false
        if (!profile.subscription_end_date) return true
        const expiryDate = endOfDay(new Date(profile.subscription_end_date))
        return !isPast(expiryDate)
    })()

    const isExpertMode = profile?.is_expert_mode === true

    const toggleExpertMode = async (enabled: boolean) => {
        if (!user) return
        localStorage.setItem(`expert_mode_${user.id}`, String(enabled))
        setProfile(prev => prev ? { ...prev, is_expert_mode: enabled } : null)
        if (profile) {
            localStorage.setItem(`profile_cache_${user.id}`, JSON.stringify({ ...profile, is_expert_mode: enabled }))
        }
        toast.success(enabled ? '⚡ Modo Experto activado' : '🟢 Modo Práctico activado')
        try {
            await supabase
                .from('profiles')
                .update({ is_expert_mode: enabled })
                .eq('id', user.id)
        } catch (e) {
            // Local preference is already persisted
        }
    }

    const updateProfile = async (updates: Partial<Profile>) => {
        if (!user) return
        setProfile(prev => {
            const next = prev ? { ...prev, ...updates } : (updates as Profile)
            try {
                localStorage.setItem(`profile_cache_${user.id}`, JSON.stringify(next))
            } catch {}
            return next
        })
        try {
            await supabase
                .from('profiles')
                .update(updates)
                .eq('id', user.id)
        } catch (e) {
            console.error('Error updating profile in Supabase:', e)
        }
    }

    return (
        <ProfileContext.Provider value={{
            profile,
            loading,
            isPremium: ownPremiumValid || isAdminUser || inheritedPremium,
            isAdmin: isAdminUser,
            isInherited: inheritedPremium,
            isExpertMode,
            toggleExpertMode,
            upgradeToPremium,
            updateProfile,
            refreshProfile: async (overrideData?: Partial<Profile>) => {
                if (overrideData) {
                    setProfile(prev => {
                        const next = prev ? { ...prev, ...overrideData } : (overrideData as Profile)
                        if (user) {
                            try {
                                localStorage.setItem(`profile_cache_${user.id}`, JSON.stringify(next))
                            } catch {}
                        }
                        return next
                    })
                }
                if (user) await loadProfile(user.id)
            }
        }}>
            {children}
        </ProfileContext.Provider>
    )
}

export const useProfile = () => {
    const context = useContext(ProfileContext)
    if (context === undefined) {
        throw new Error('useProfile must be used within a ProfileProvider')
    }
    return context
}

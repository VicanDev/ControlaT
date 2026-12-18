import { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { Loader2 } from 'lucide-react'
import AppLayout from './AppLayout'
import { UnifiedNextShell } from '@/ui-next/shell/UnifiedNextShell'
import { GlobalTransactionModalHost } from '@/components/global/GlobalTransactionModalHost'
import { GlobalModalsHost } from '../components/global/GlobalModalsHost'
import { GlobalSyncReviewHost } from '../components/global/GlobalSyncReviewHost'
import { toast } from 'react-hot-toast'
import { useProfile } from '../context/ProfileContext'
import OneSignal from 'react-onesignal'
import { useUserActivity } from '@/hooks/useUserActivity'
import { useIOSPWABackgroundResume } from '@/hooks/useIOSPWABackgroundResume'
import { isIOS, isAndroid } from '@/utils/device'
import { useShouldUseNextUi } from '@/hooks/useShouldUseNextUi'
import { useAccountFamilyIds, useAccountProfiles } from '@/hooks/useJointAccount'
import { JointWelcomeOverlay } from '@/ui-next/components/JointWelcomeOverlay'
import { transactionService } from '@/services/transactions'
import { logger } from '@/utils/logger'

import { useGlobalRealtimeSync } from '@/hooks/useGlobalRealtimeSync'
import { Tutorial } from '../components/onboarding/Tutorial'

export default function ProtectedLayout() {
    const { profile, loading: profileLoading } = useProfile()
    const { session, loading, signOut } = useAuth()
    const { data: familyIds } = useAccountFamilyIds(session?.user?.id)
    const { data: familyProfiles } = useAccountProfiles(session?.user?.id)
    const navigate = useNavigate()
    const queryClient = useQueryClient()

    const lastActivityRef = useRef(Date.now())
    const location = useLocation() // Use React Router location
    useUserActivity() // ❤️ Heartbeat
    useIOSPWABackgroundResume() // iOS PWA: recarga al volver de background si estuvo ≥2.5s (WebKit freeze)
    useGlobalRealtimeSync(session?.user?.id) // ⚡ Sincronización en tiempo real de Grado Bancario
    const useNextUi = useShouldUseNextUi()

    // --- JOINT UNIFICATION LOGIC HOOKS (Must be at the top level) ---
    const [showJointWelcome, setShowJointWelcome] = useState(false)
    const isLinked = familyIds && familyIds.length > 1
    const isJointRoute = location.pathname.startsWith('/joint')
    
    // 1. Define Exempt Routes that should NOT be forced into /joint prefix
    const EXEMPT_ROUTES = [
        '/admin', 
        '/profile', 
        '/joint-account', 
        '/success', 
        '/onboarding', 
        '/help', 
        '/funciones-y-planes', 
        '/achievements', 
        '/premium', 
        '/pricing', 
        '/mas',
        '/blog'
    ]
    const isExempt = EXEMPT_ROUTES.some(route => location.pathname.startsWith(route))
    
    // 1. Force Redirection to Joint Mode if linked
    useEffect(() => {
        if (isLinked && !isJointRoute && !isExempt && !profileLoading && session) {
            // Use a small delay to ensure WorldContext picks it up or just navigate
            navigate('/joint/vista-general', { replace: true })
        }
    }, [isLinked, isJointRoute, isExempt, profileLoading, session, navigate])

    // 2. Data Fusion (Promote ALL family members' personal data → joint)
    useEffect(() => {
        if (isLinked && session?.user?.id && familyIds && familyIds.length > 1) {
            const fusionKey = `controlat_fusion_v2_${session.user.id}`
            if (!localStorage.getItem(fusionKey)) {
                const performFusion = async () => {
                    try {
                        logger.log('Starting Finance Fusion v2 for ALL family members...', familyIds)
                        
                        // Promote data for EVERY member of the family, not just the current user
                        for (const memberId of familyIds) {
                            await transactionService.promotePersonalToJoint(memberId)
                            
                            // NOTE: Accounts, Subscriptions, Goals, and Debts are intentionally NOT promoted to 'joint' here.
                            // In joint mode, their respective services fetch by user_id IN (familyIds),
                            // preserving each record's creator identity (user_id) and owner badge (e.g. JUAN, NORMA).
                            // Promoting accounts to 'joint' would corrupt the personal owner badge logic.
                        }
                        
                        // ⚡ Sync UI: Invalidate all queries to show the new 'joint' data immediately
                        await queryClient.invalidateQueries()
                        
                        localStorage.setItem(fusionKey, 'true')
                        logger.log('Finance Fusion v2 Completed Successfully for', familyIds.length, 'members')
                    } catch (e) {
                        logger.error('Fusion v2 failed:', e)
                    }
                }
                performFusion()
            }
        }
    }, [isLinked, session?.user?.id, familyIds])

    // 3. Welcome Overlay Logic
    useEffect(() => {
        if (isLinked && session?.user?.id) {
            const welcomeKey = `controlat_joint_welcome_seen_v2_${session.user.id}`
            if (!localStorage.getItem(welcomeKey)) {
                // Short timeout to let the page load behind
                const timer = setTimeout(() => setShowJointWelcome(true), 1500)
                localStorage.setItem(welcomeKey, 'true')
                return () => clearTimeout(timer)
            }
        }
    }, [isLinked, session?.user?.id])

    // --- SESSION & ACTIVITY HOOKS ---

    useEffect(() => {
        if (!session) return

        const handleActivity = () => {
            lastActivityRef.current = Date.now()
        }

        // Events to detect activity
        const events = ['mousedown', 'keydown', 'scroll', 'touchstart']

        // Throttled handler to prevent excessive updates (update max once per second)
        let timeoutId: any = null
        const throttledHandler = () => {
            if (!timeoutId) {
                handleActivity()
                timeoutId = setTimeout(() => {
                    timeoutId = null
                }, 1000)
            }
        }

        events.forEach(event => window.addEventListener(event, throttledHandler))

        // En móvil revisamos cada 2 min para reducir presión (TWA Android puede colgarse con intervalos cortos)
        const intervalMs = (isIOS() || isAndroid()) ? 120 * 1000 : 60 * 1000
        const checkInterval = setInterval(() => {
            const timeSinceLastActivity = Date.now() - lastActivityRef.current
            const THRESHOLD = 30 * 60 * 1000 // 30 mins

            if (timeSinceLastActivity > THRESHOLD) {
                signOut()
                toast.error('Sesión cerrada por seguridad (30 min de inactividad)')
            }
        }, intervalMs)

        return () => {
            events.forEach(event => window.removeEventListener(event, throttledHandler))
            clearInterval(checkInterval)
            if (timeoutId) clearTimeout(timeoutId)
        }
    }, [session, signOut])

    // 🔔 Prompt for Notifications (Mobile + Logged In + Not Subscribed)
    useEffect(() => {
        if (!session) return

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

        if (isMobile) {
            // Retrasar el prompt para no sumar carga al hilo principal (TWA Android puede colgarse)
            const delayMs = isIOS() ? 5000 : isAndroid() ? 8000 : 3000
            const timer = setTimeout(() => {
                // Diferir trabajo async para no bloquear el frame (importante en iOS)
                setTimeout(async () => {
                    try {
                        const optedIn = await OneSignal.User.PushSubscription.optedIn
                        if (!optedIn) {
                            OneSignal.login(session.user.id).catch(console.error)
                            if (isIOS()) OneSignal.Notifications.requestPermission()
                            else OneSignal.Slidedown.promptPush()
                        }
                    } catch (e) {
                        console.error('OneSignal Check Error:', e)
                        OneSignal.login(session.user.id).catch(console.error)
                        if (isIOS()) OneSignal.Notifications.requestPermission()
                        else OneSignal.Slidedown.promptPush()
                    }
                }, 0)
            }, delayMs)

            return () => clearTimeout(timer)
        }
    }, [session])

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        )
    }

    if (!session) {
        // Save any pending widget shortcut intent so it can be replayed after login
        const params = new URLSearchParams(window.location.search)
        const action = params.get('action')
        if (action) {
            localStorage.setItem('controlat_pending_action', action)
        }
        return <Navigate to="/login" replace />
    }

    // 🎓 Redirect to onboarding if not completed
    // Check onboarding status (DB source of truth ONLY)
    // We rely on ProfileContext's internal caching for offline support
    const hasProfileFlag = profile?.has_seen_onboarding === true || profile?.has_seen_tutorial === true

    // Cloud Fallback: Check Auth Metadata (in case profiles table update failed)
    const hasMetaFlag = session.user?.user_metadata?.onboarding_completed === true

    const hasCompletedOnboarding = hasProfileFlag || hasMetaFlag

    // Fallback: Check local storage (prevents loops when cache is stale)
    // We append user.id to ensure this is specific to the current user
    const localOnboarding = localStorage.getItem(`controlat_onboarding_completed_${session.user.id}`)

    // Only redirect if profile is loaded to avoid premature redirects
    // AND if local storage doesn't say we're done (double check)
    if (session.user && !profileLoading && !hasCompletedOnboarding && !localOnboarding) {
        const isAppUser = session.user?.user_metadata?.registered_from === 'app'
        if (isAppUser) {
            if (location.pathname !== '/bienvenida') {
                return <Navigate to="/bienvenida?source=app" replace />
            }
        } else if (location.pathname !== '/onboarding') {
            return <Navigate to="/onboarding" replace />
        }
    }

    const partnerName = familyProfiles?.find(p => p.id !== session?.user?.id)?.full_name

    return (
        <>
            {useNextUi ? <UnifiedNextShell /> : <AppLayout />}
            <GlobalTransactionModalHost />
            <GlobalModalsHost />
            <GlobalSyncReviewHost />
            <Tutorial />
            {showJointWelcome && (
                <JointWelcomeOverlay 
                    partnerName={partnerName} 
                    onClose={() => setShowJointWelcome(false)} 
                />
            )}
        </>
    )
}

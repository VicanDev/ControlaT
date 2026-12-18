import { useEffect } from 'react'
import { supabase } from '@/services/supabase'
import { useAuth } from '@/context/AuthContext'
import { isIOS } from '@/utils/device'

const HEARTBEAT_INTERVAL = 5 * 60 * 1000 // 5 minutes (More responsive for Admin Panel)

export function useUserActivity() {
    const { session } = useAuth()

    useEffect(() => {
        if (!session?.user) return

        const updateHeartbeat = async () => {
            try {
                // Fetch current last_seen from database
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('last_seen')
                    .eq('id', session.user.id)
                    .single()

                const now = Date.now()
                const lastSeen = profile?.last_seen ? new Date(profile.last_seen).getTime() : 0

                // Update if user hasn't been seen in the last 5 minutes
                if (!profile?.last_seen || now - lastSeen > HEARTBEAT_INTERVAL) {
                    const { error } = await supabase
                        .from('profiles')
                        .update({ last_seen: new Date().toISOString() })
                        .eq('id', session.user.id)

                    if (!error) {
                        console.log('❤️ Activity Heartbeat sent')
                    }
                }
            } catch (err) {
                console.error('Failed to send activity heartbeat', err)
            }
        }

        // Run on mount
        updateHeartbeat()

        // iOS PWA: NO ejecutar heartbeat al volver — evita fetches que pueden agravar el cuelgue (WebKit bug).
        // En otros dispositivos: diferir 500ms para no competir con usePageFocus.
        const handleVisibilityChange = () => {
            if (document.visibilityState !== 'visible') return
            if (isIOS()) return
            setTimeout(updateHeartbeat, 500)
        }

        document.addEventListener('visibilitychange', handleVisibilityChange)

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange)
        }
    }, [session?.user])
}

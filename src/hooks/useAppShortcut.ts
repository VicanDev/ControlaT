// =====================================================
// CONTROLAT - useAppShortcut Hook
// Detects PWA/App Shortcut actions from URL params (?action=...)
// and dispatches the appropriate CustomEvent to open modals.
// Uses React Router location so it works when navigating from Landing to vista-general.
// =====================================================
import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'

type ShortcutAction = 'add_expense' | 'add_income' | 'voice_expense' | 'smart_paste'

const shortcutToasts: Record<ShortcutAction, () => void> = {
    add_expense: () => toast('💸 Registra tu gasto rápidamente', { icon: '⚡', duration: 2500 }),
    add_income: () => toast('💰 Registra tu ingreso', { icon: '✅', duration: 2500 }),
    voice_expense: () => toast('🎤 Habla ahora, la IA te escucha...', { icon: '🤖', duration: 3000 }),
    smart_paste: () => toast('✨ Pega el texto y extraemos los datos', { icon: '📋', duration: 2500 }),
}

export function useAppShortcut() {
    const navigate = useNavigate()
    const location = useLocation()

    useEffect(() => {
        const params = new URLSearchParams(location.search)
        const action = params.get('action') as ShortcutAction | null

        if (!action) return

        // Clean the URL immediately so on refresh it doesn't retrigger
        navigate(location.pathname, { replace: true })

        // Short delay so AppLayout modal listener is attached and TWA has finished mounting
        const timer = setTimeout(() => {
            shortcutToasts[action]?.()

            switch (action) {
                case 'add_expense':
                    window.dispatchEvent(new CustomEvent('open-transaction-modal', {
                        detail: { defaultType: 'expense' }
                    }))
                    break

                case 'add_income':
                    window.dispatchEvent(new CustomEvent('open-transaction-modal', {
                        detail: { defaultType: 'income' }
                    }))
                    break

                case 'voice_expense':
                    window.dispatchEvent(new CustomEvent('open-transaction-modal', {
                        detail: { defaultType: 'expense', autoVoice: true }
                    }))
                    break

                case 'smart_paste':
                    window.dispatchEvent(new CustomEvent('open-transaction-modal', {
                        detail: { defaultType: 'expense', autoMagicPaste: true }
                    }))
                    break
            }
        }, 500)

        return () => clearTimeout(timer)
    }, [location.pathname, location.search, navigate])
}

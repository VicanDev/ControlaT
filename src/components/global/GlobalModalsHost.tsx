import { useState, useEffect } from 'react'
import { GlobalTransferModalHost } from './GlobalTransferModalHost'
import { PremiumModal } from '../PremiumModal'
import { ReferralModal } from '../referrals/ReferralModal'
import { ChatAssistant } from '../tools/ChatAssistant'

/**
 * Host Global para Modales de UI-Next
 * Centraliza la instanciación de modales transversales a la App
 * utilizando Eventos de Ventana para su apertura, desacoplando
 * la lógica del Shell/AppLayout activo.
 */
export function GlobalModalsHost() {

    const [isPremiumOpen, setIsPremiumOpen] = useState(false)
    const [isReferralOpen, setIsReferralOpen] = useState(false)

    useEffect(() => {
        const handleOpenPremium = () => setIsPremiumOpen(true)
        const handleOpenReferral = () => setIsReferralOpen(true)

        window.addEventListener('open-premium-modal', handleOpenPremium)
        window.addEventListener('open-referral-modal', handleOpenReferral)

        return () => {
            window.removeEventListener('open-premium-modal', handleOpenPremium)
            window.removeEventListener('open-referral-modal', handleOpenReferral)
        }
    }, [])

    return (
        <>
            {/* Modal Components */}
            <GlobalTransferModalHost />
            <PremiumModal isOpen={isPremiumOpen} onClose={() => setIsPremiumOpen(false)} />
            <ReferralModal isOpen={isReferralOpen} onClose={() => setIsReferralOpen(false)} />
            <ChatAssistant />
        </>
    )
}

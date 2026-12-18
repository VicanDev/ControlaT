import { useState, useEffect } from 'react'
import { Modal } from '../ui/Modal'
import { TransactionForm } from '../transactions/TransactionForm'

export function GlobalTransactionModalHost() {
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false)
    const [shortcutDefaultType, setShortcutDefaultType] = useState<'income' | 'expense' | undefined>(undefined)
    const [modalFirstRun, setModalFirstRun] = useState(false)

    // Replay pending shortcut action when entering app without going through Login
    useEffect(() => {
        const pendingAction = localStorage.getItem('controlat_pending_action')
        if (!pendingAction) return
        localStorage.removeItem('controlat_pending_action')
        const actionMap: Record<string, object> = {
            add_expense: { defaultType: 'expense' },
            add_income: { defaultType: 'income' },
            voice_expense: { defaultType: 'expense', autoVoice: true },
            smart_paste: { defaultType: 'expense', autoMagicPaste: true },
        }
        const detail = actionMap[pendingAction]
        if (detail) {
            const t = setTimeout(() => {
                window.dispatchEvent(new CustomEvent('open-transaction-modal', { detail }))
            }, 800)
            return () => clearTimeout(t)
        }
    }, [])

    useEffect(() => {
        // ═══════════════════════════════════════════════════════════════
        // ANTI-DUPLICATE GUARD — Fix for duplicate transaction submissions
        // ═══════════════════════════════════════════════════════════════
        // Root cause: the 'open-transaction-modal' CustomEvent can fire more
        // than once in rapid succession due to:
        //   1. Shell transition races between UnifiedNextShell and AppLayout,
        //      both of which dispatch the same event.
        //   2. OS-level double-tap on mobile (touch events fire twice).
        //   3. Programmatic double-dispatch from shortcut handlers.
        //
        // Using a ref (not state) because the listener closure captures the
        // initial value of state — a ref is always current inside closures.
        // ═══════════════════════════════════════════════════════════════
        let isOpenRef = false
        let lastEventTs = 0

        const handleOpenModal = (e: Event) => {
            const now = Date.now()

            // Guard 1: Debounce — ignore any event within 500ms of the previous one.
            if (now - lastEventTs < 500) return
            lastEventTs = now

            // Guard 2: If the modal is already open, ignore completely.
            // This prevents a second TransactionForm from mounting and submitting.
            if (isOpenRef) return

            const detail = (e as CustomEvent).detail
            if (detail?.defaultType) setShortcutDefaultType(detail.defaultType)
            if (detail?.firstRun) setModalFirstRun(true)

            isOpenRef = true
            setIsTransactionModalOpen(true)
        }

        const handleCloseModal = () => {
            isOpenRef = false
        }

        window.addEventListener('open-transaction-modal', handleOpenModal)
        window.addEventListener('close-transaction-modal', handleCloseModal)
        
        return () => {
            window.removeEventListener('open-transaction-modal', handleOpenModal)
            window.removeEventListener('close-transaction-modal', handleCloseModal)
        }
    }, [])

    const handleClose = () => {
        setIsTransactionModalOpen(false)
        setShortcutDefaultType(undefined)
        setModalFirstRun(false)
        
        // Dispath event so the useEffect can reset the ref
        window.dispatchEvent(new CustomEvent('close-transaction-modal'))
    }

    return (
        <Modal
            title={modalFirstRun ? 'Registra tu primer movimiento' : (shortcutDefaultType === 'income' ? 'Nuevo Ingreso' : 'Nueva Transacción')}
            isOpen={isTransactionModalOpen}
            closeOnBackdropClick={false}
            onClose={handleClose}
            maxWidth="4xl"
        >
            <TransactionForm
                onSuccess={handleClose}
                onCancel={handleClose}
                defaultType={shortcutDefaultType}
                firstRun={modalFirstRun}
            />
        </Modal>
    )
}

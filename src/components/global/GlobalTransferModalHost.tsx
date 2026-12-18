import { useState, useEffect } from 'react'
import { AccountTransferModal } from '../accounts/AccountTransferModal'
import { transactionService } from '../../services/transactions'
import { useQueryClient } from '@tanstack/react-query'
import { accountService } from '../../services/accounts'
import { useWorld } from '@/context/WorldContext'

export function GlobalTransferModalHost() {
    const [isOpen, setIsOpen] = useState(false)
    const { mode } = useWorld()
    const queryClient = useQueryClient()

    useEffect(() => {
        const handleOpen = () => setIsOpen(true)
        window.addEventListener('open-transfer-modal', handleOpen)
        return () => window.removeEventListener('open-transfer-modal', handleOpen)
    }, [])

    const handleConfirm = async (fromAccountId: string, toAccountId: string, amount: number, description: string, date: string, exchangeRate?: number) => {
        try {
            const accounts = await accountService.getAccounts(undefined, mode)
            const fromAccount = accounts.find(a => a.id === fromAccountId)
            
            await transactionService.createTransfer({
                fromAccountId,
                toAccountId,
                amount,
                description,
                date,
                currency: fromAccount?.currency || 'PEN',
                exchangeRate: exchangeRate || 1
            })

            setIsOpen(false)
            queryClient.invalidateQueries({ queryKey: ['accounts'] })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
        } catch (error) {
            console.error('Transfer error:', error)
            throw error // Dejamos que AccountTransferModal maneje el toast de error
        }
    }

    return (
        <AccountTransferModal
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            onConfirm={handleConfirm}
        />
    )
}

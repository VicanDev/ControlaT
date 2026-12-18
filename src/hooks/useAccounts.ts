
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { accountService } from '../services/accounts'
import type { Account } from '../types'
import toast from 'react-hot-toast'

// `_world` is kept in the signature so callers can still pass `useAccounts(mode)` for future UI-level filtering.
// The DB query no longer branches on it — it always uses dynamic familyIds detection.
export function useAccounts(_world: 'personal' | 'joint' = 'personal') {
    const queryClient = useQueryClient()

    // NOTE: Both worlds query the same dynamic family-aware data from the DB.
    // The `world` param is only used for UI-level display filtering (see filteredAccounts in pages).
    // Using a unified cache key ['accounts'] prevents stale splits between personal/joint views.
    const { data: accounts = [], isLoading, error } = useQuery({
        queryKey: ['accounts'],
        queryFn: () => accountService.getAccounts(),
        staleTime: 1000 * 5, // 5 segundos
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
    })

    const { data: archivedAccounts = [], isLoading: isLoadingArchived } = useQuery({
        queryKey: ['accounts', 'archived'],
        queryFn: () => accountService.getArchivedAccounts(),
        staleTime: 1000 * 5, // 5 segundos
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
    })

    const createAccount = useMutation({
        mutationFn: (newAccount: Omit<Account, 'id' | 'created_at' | 'balance'> & { balance?: number }) =>
            accountService.createAccount({ ...newAccount, world: newAccount.world || 'personal' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            toast.success('Cuenta creada exitosamente')
        },
        onError: (err) => {
            console.error(err)
            toast.error('Error al crear cuenta')
        }
    })

    const updateAccount = useMutation({
        mutationFn: ({ id, updates }: { id: string; updates: Partial<Account> }) =>
            accountService.updateAccount(id, updates),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            toast.success('Cuenta actualizada')
        },
        onError: (err) => {
            console.error(err)
            toast.error('Error al actualizar cuenta')
        }
    })

    const deleteAccount = useMutation({
        mutationFn: accountService.deleteAccount,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            toast.success('Cuenta eliminada')
        },
        onError: (err) => {
            console.error(err)
            toast.error('Error al eliminar cuenta (¿Tiene transacciones?)')
        }
    })

    const reactivateAccount = useMutation({
        mutationFn: accountService.reactivateAccount,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            toast.success('Cuenta reactivada')
        },
        onError: (err) => {
            console.error(err)
            toast.error('Error al reactivar la cuenta')
        }
    })

    const setDefaultAccount = useMutation({
        mutationFn: (accountId: string) => accountService.setDefaultAccount(accountId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            toast.success('⭐ Cuenta predeterminada actualizada para WhatsApp')
        },
        onError: (err) => {
            console.error(err)
            toast.error('Error al cambiar la cuenta predeterminada')
        }
    })

    const { data: pausedAccounts = [], isLoading: isLoadingPaused } = useQuery({
        queryKey: ['accounts', 'paused-joint'],
        queryFn: () => accountService.getPausedJointAccounts(),
        staleTime: 1000 * 5, // 5 segundos
        refetchOnMount: 'always',
        refetchOnWindowFocus: true,
    })

    const convertToPersonal = useMutation({
        mutationFn: (accountId: string) => accountService.convertToPersonal(accountId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
            toast.success('🎉 Cuenta convertida a Personal exitosamente')
        },
        onError: (err: any) => {
            console.error(err)
            toast.error(err.message || 'Error al convertir la cuenta')
        }
    })

    return {
        accounts,
        archivedAccounts,
        pausedAccounts,
        isLoading,
        isLoadingArchived,
        isLoadingPaused,
        error,
        createAccount,
        updateAccount,
        deleteAccount,
        reactivateAccount,
        setDefaultAccount,
        convertToPersonal
    }
}

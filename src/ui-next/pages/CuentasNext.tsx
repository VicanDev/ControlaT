import { useState, useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { Plus, ArrowRightLeft, Landmark, Coins, Archive, ArchiveRestore, TrendingUp, TrendingDown, Edit2, Trash2, User, Users, Sparkles, Scale } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { accountService } from '../../services/accounts'
import { transactionService } from '../../services/transactions'
import { CreditCard } from '../../components/accounts/CreditCard'
import { AccountForm } from '../../components/accounts/AccountForm'
import { SharedAccountDetails } from '../../components/accounts/SharedAccountDetails'
import { CreditCardPaymentModal } from '../../components/accounts/CreditCardPaymentModal'
import { ConvertAccountModal } from '../../components/accounts/ConvertAccountModal'
import { AdjustBalanceModal } from '../../components/accounts/AdjustBalanceModal'
import { PausedJointAccountsVault } from '../../components/accounts/PausedJointAccountsVault'
import { AccountCardSkeleton } from '../../components/skeletons/AccountCardSkeleton'
import { SkeletonStats } from '../../components/ui/Skeleton'
import type { Account, Transaction, CurrencyCode } from '../../types'

import { useCurrency } from '../../context/CurrencyContext'
import toast from 'react-hot-toast'
import { Modal } from '../../components/ui/Modal'
import { PrivacyMask } from '../../components/ui/PrivacyMask'
import { useAuth } from '../../context/AuthContext'
import { format as formatDate } from 'date-fns'
import { es } from 'date-fns/locale'
import { parseDateLocal, formatTimeLocal } from '../../utils/dateParser'
import { isTransactionDateMutable, transactionMutationWindowHint } from '@/utils/transactionMutationWindow'
import { useProfile } from '../../context/ProfileContext'
import { useAccountProfiles } from '../../hooks/useJointAccount'
import { sharedAccountsService } from '../../services/sharedAccountsService'
import type { SharedAccount } from '../../types/jointAccount'
import { getCurrencyLabel } from '../../utils/currencyLabels'
import { useQueryClient } from '@tanstack/react-query'
import { useAccounts } from '../../hooks/useAccounts'
import { useWorld } from '@/context/WorldContext'

import { ScreenHeader } from '../components/ScreenHeader'
import { Card } from '../components/Card'

/** Redondeo bancario: centavos exactos */
function roundToCent(amount: number): number {
    return Math.round(amount * 100) / 100
}

export default function CuentasNext() {
    const { formatExplicit } = useCurrency()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { user: authUser } = useAuth()
    const { mode } = useWorld()
    const { accounts = [], archivedAccounts = [], pausedAccounts = [], isLoading, isLoadingPaused, createAccount, reactivateAccount, setDefaultAccount, convertToPersonal } = useAccounts(mode)
    const queryClient = useQueryClient()

    const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)
    const [accountToConvert, setAccountToConvert] = useState<Account | null>(null)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [selectedSharedAccount, setSelectedSharedAccount] = useState<SharedAccount | null>(null)
    const [isSharedDetailsOpen, setIsSharedDetailsOpen] = useState(false)
    const [accountTransactions, setAccountTransactions] = useState<Transaction[]>([])
    const [paymentAccount, setPaymentAccount] = useState<Account | null>(null)
    const [adjustAccount, setAdjustAccount] = useState<Account | null>(null)
    const [showArchived, setShowArchived] = useState(false)
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'shared' | 'mine' | 'partner'>('all')

    const location = useLocation()

    useEffect(() => {
        if (location.state?.openCreateModal) {
            setIsCreateModalOpen(true)
            window.history.replaceState({}, document.title)
        }
    }, [location.state?.openCreateModal])

    // Sync with global mode
    useEffect(() => {
        setSelectedAccount(null)
        setSelectedSharedAccount(null)
        setIsSharedDetailsOpen(false)
    }, [mode])

    useEffect(() => {
        if (selectedAccount) {
            loadAccountTransactions(selectedAccount.id)
        } else {
            setAccountTransactions([])
        }
    }, [selectedAccount])

    const loadAccountTransactions = async (accountId: string) => {
        try {
            const txs = await transactionService.getTransactionsByAccount(accountId)
            setAccountTransactions(txs)
        } catch (error) {
            console.error(error)
        }
    }

    const handleDeleteTransaction = async (id: string) => {
        const tx = accountTransactions.find((t) => t.id === id)
        if (tx?.user_id && authUser?.id && tx.user_id !== authUser.id) {
            toast.error('No puedes eliminar movimientos registrados por tu pareja')
            return
        }
        if (tx && !isTransactionDateMutable(tx.date)) {
            toast.error(transactionMutationWindowHint())
            return
        }
        if (!confirm('¿Estás seguro de eliminar esta transacción?')) return
        try {
            await transactionService.deleteTransaction(id)
            toast.success('Transacción eliminada')
            if (selectedAccount) loadAccountTransactions(selectedAccount.id)
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
        } catch (error) {
            toast.error('Error al eliminar transacción')
        }
    }

    const handlePayCard = (account: Account) => {
        setPaymentAccount(account)
    }

    const confirmCardPayment = async (amount: number, fromAccountId: string | null, date: string) => {
        if (!paymentAccount) return

        try {
            if (fromAccountId) {
                await transactionService.createTransfer({
                    fromAccountId,
                    toAccountId: paymentAccount.id,
                    amount,
                    description: `Pago Tarjeta: ${paymentAccount.name}`,
                    date,
                    currency: paymentAccount.currency || 'PEN',
                    exchangeRate: 1
                })
            } else {
                await transactionService.addTransaction({
                    account_id: paymentAccount.id,
                    amount,
                    type: 'income',
                    description: `Pago Tarjeta (Externo): ${paymentAccount.name}`,
                    date,
                    currency: paymentAccount.currency || 'PEN',
                    exchange_rate: 1,
                    user_id: authUser?.id || '',
                    category_id: null,
                    world: mode
                })
            }

            toast.success('Pago registrado exitosamente')
            setPaymentAccount(null)
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
        } catch (error) {
            console.error(error)
            toast.error('Error al registrar pago')
        }
    }

    const handleCreateAccount = async (data: any) => {
        try {
            await createAccount.mutateAsync(data)
            setIsCreateModalOpen(false)
        } catch (error) {
            console.error(error)
        }
    }

    const handleUpdateAccount = async (data: any) => {
        if (!selectedAccount) return
        const isShared = Boolean(selectedAccount.is_shared)
        if (selectedAccount.user_id && authUser?.id && selectedAccount.user_id !== authUser.id && !isShared) {
            toast.error('No puedes editar cuentas personales de tu pareja')
            return
        }
        try {
            await accountService.updateAccount(selectedAccount.id, data)
            toast.success('Cuenta actualizada correctamente')
            setIsEditModalOpen(false)
            setSelectedAccount(null)
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
        } catch (error) {
            console.error(error)
            toast.error('Error al actualizar la cuenta')
        }
    }

    const handleDeleteAccount = async (id: string) => {
        const acc = accounts.find((a: Account) => a.id === id) || archivedAccounts.find((a: Account) => a.id === id)
        const isShared = Boolean(acc?.is_shared)
        if (acc && acc.user_id && authUser?.id && acc.user_id !== authUser.id && !isShared) {
            toast.error('No puedes eliminar cuentas personales de tu pareja')
            return
        }
        if (!confirm('¿Estás seguro de querer eliminar/archivar esta cuenta? Esta acción no se puede deshacer.')) return
        try {
            const result: any = await accountService.deleteAccount(id)
            if (result.success) {
                toast.success(result.message)
            } else {
                toast.error(result.message || 'Error al eliminar cuenta')
            }
            setIsEditModalOpen(false)
            setSelectedAccount(null)
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
        } catch (error) {
            console.error(error)
            toast.error('Error al procesar la solicitud')
        }
    }

    const handleAccountClick = (account: Account) => {
        // Abrimos el modal estándar inmediatamente para evitar bloqueos
        setSelectedAccount(account)

        // Si es una cuenta compartida, intentamos cargar detalles extendidos en segundo plano
        if (account.is_shared) {
            sharedAccountsService.getSharedAccountById(account.id)
                .then(({ data }) => {
                    if (data) {
                        setSelectedSharedAccount(data)
                        setIsSharedDetailsOpen(true)
                        // Cerramos el estándar si logramos abrir el extendido
                        setSelectedAccount(null)
                    }
                })
                .catch(err => {
                    console.error('Error loading shared details (silent fallback):', err)
                })
        }
    }

/**
 * Ordena las cuentas jerárquicamente:
 * 1. ⭐ Predeterminada primero
 * 2. 👤 Cuentas propias del usuario (ordenadas por divisa y tipo: débito, efectivo, ahorros -> crédito)
 * 3. 👥 Cuentas compartidas / mancomunadas
 * 4. 🔒 Cuentas de la pareja (solo lectura)
 */
function sortAccountsHierarchical(accountList: Account[], currentUserId?: string, defaultCurrency: string = 'PEN'): Account[] {
    const typePriority: Record<string, number> = {
        debit: 0,
        cash: 1,
        savings: 2,
        credit: 3
    }

    return [...accountList].sort((a, b) => {
        // 1. Predeterminada siempre primero absoluto
        if (a.is_default && !b.is_default) return -1
        if (!a.is_default && b.is_default) return 1

        // 2. Jerarquía de propiedad (0 = Mía, 1 = Compartida, 2 = Pareja)
        const getRank = (acc: Account) => {
            const isShared = Boolean(acc.is_shared)
            if (isShared) return 1
            if (!acc.user_id || !currentUserId || acc.user_id === currentUserId) return 0
            return 2
        }
        const rankA = getRank(a)
        const rankB = getRank(b)
        if (rankA !== rankB) return rankA - rankB

        // 3. Moneda (Moneda principal del usuario primero)
        const currA = a.currency || 'PEN'
        const currB = b.currency || 'PEN'
        if (currA !== currB) {
            if (currA === defaultCurrency) return -1
            if (currB === defaultCurrency) return 1
            return currA.localeCompare(currB)
        }

        // 4. Tipo de cuenta (Líquidas primero: débito, efectivo, ahorros -> luego crédito)
        const typeA = typePriority[a.type] ?? 99
        const typeB = typePriority[b.type] ?? 99
        if (typeA !== typeB) return typeA - typeB

        // 5. Nombre alfabético
        return (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
    })
}

    const filteredAccounts = accounts.filter(acc => {
        if (mode !== 'joint' || ownerFilter === 'all') return true
        const isJoint = Boolean(acc.is_shared)
        if (ownerFilter === 'shared') return isJoint
        if (ownerFilter === 'mine') return acc.user_id === authUser?.id && !isJoint
        if (ownerFilter === 'partner') return acc.user_id !== authUser?.id && !isJoint
        return true
    })

    const sortedFilteredAccounts = useMemo(() => {
        return sortAccountsHierarchical(filteredAccounts, authUser?.id, profile?.currency || 'PEN')
    }, [filteredAccounts, authUser?.id, profile?.currency])

    const filteredArchived = archivedAccounts.filter(acc => {
        if (mode !== 'joint' || ownerFilter === 'all') return true
        const isJoint = Boolean((acc as any).is_shared)
        if (ownerFilter === 'shared') return isJoint
        if (ownerFilter === 'mine') return acc.user_id === authUser?.id && !isJoint
        if (ownerFilter === 'partner') return acc.user_id !== authUser?.id && !isJoint
        return true
    })

    const accountsByCurrency = useMemo(() => {
        return sortedFilteredAccounts.reduce((acc: Record<CurrencyCode, Account[]>, account: Account) => {
            const code = (account.currency || 'PEN') as CurrencyCode
            if (!acc[code]) acc[code] = []
            acc[code].push(account)
            return acc
        }, {} as Record<CurrencyCode, Account[]>)
    }, [sortedFilteredAccounts])

    const totalsByCurrency = (Object.entries(accountsByCurrency) as [CurrencyCode, Account[]][]).reduce(
        (acc: Record<CurrencyCode, { assets: number; liabilities: number; net: number }>,
            [code, accts]: [CurrencyCode, Account[]]) => {
            let assets = 0
            let liabilities = 0
            for (const a of accts) {
                const amt = roundToCent(a.balance ?? 0)
                if (a.type === 'credit') {
                    liabilities = roundToCent(liabilities + amt)
                } else {
                    assets = roundToCent(assets + amt)
                }
            }
            acc[code] = {
                assets,
                liabilities,
                net: roundToCent(assets - liabilities),
            }
            return acc
        },
        {} as Record<CurrencyCode, { assets: number; liabilities: number; net: number }>
    )

    return (
        <div className="pb-24 max-w-7xl mx-auto space-y-6">
            <ScreenHeader
                title={mode === 'joint' ? "Nuestras Cuentas y Tarjetas" : "Mis Cuentas y Tarjetas"}
                subtitle={mode === 'joint' ? "Patrimonio compartido del equipo" : "Gestión de activos y deudas"}
                showBack
                icon={<Landmark size={24} className="text-primary-500" />}
            />

            <div className="px-4 sm:px-6">
                <Card className="p-3 mb-6 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl">
                    <div className="flex flex-row items-center gap-2">
                        <Button
                            type="button"
                            className="flex-1 sm:flex-none rounded-xl font-bold bg-primary-600 text-white shadow-lg shadow-primary-500/20 py-2.5 sm:py-2 text-sm"
                            onClick={() => setIsCreateModalOpen(true)}
                        >
                            <Plus size={18} className="mr-1.5" />
                            Nueva
                        </Button>
                        <Button
                            onClick={() => window.dispatchEvent(new CustomEvent('open-transfer-modal'))}
                            variant="outline"
                            className="flex-1 sm:flex-none border-gray-200 dark:border-white/10 rounded-xl py-2.5 sm:py-2 text-sm font-bold bg-white dark:bg-slate-800"
                        >
                            <ArrowRightLeft size={16} className="mr-2" />
                            Transferir
                        </Button>
                    </div>
                </Card>
                
                {mode === 'joint' && !isLoading && accounts.length > 0 && (
                    <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-1 px-1 no-scrollbar -mx-1">
                        {[
                            { id: 'all', label: 'Todos', icon: <Landmark size={12} /> },
                            { id: 'shared', label: 'Compartido', icon: <Users size={12} /> },
                            { id: 'mine', label: profile?.full_name?.split(' ')[0] || 'Usuario', icon: <User size={12} /> },
                            { id: 'partner', label: profiles?.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || 'Socio', icon: <User size={12} /> },
                        ].map((btn) => (
                            <button
                                key={btn.id}
                                onClick={() => setOwnerFilter(btn.id as any)}
                                className={`flex items-center gap-2 px-5 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm border ${
                                    ownerFilter === btn.id
                                        ? 'bg-primary-600 text-white border-primary-600 shadow-primary-500/20'
                                        : 'bg-white dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-slate-800'
                                }`}
                            >
                                {btn.icon}
                                {btn.label}
                            </button>
                        ))}
                    </div>
                )}

                {isLoading ? (
                    <div className="space-y-6">
                        <div className="space-y-2 animate-pulse">
                            <div className="h-4 w-32 bg-gray-200 dark:bg-slate-700 rounded" />
                            <SkeletonStats />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[1, 2, 3].map(i => (
                                <AccountCardSkeleton key={i} />
                            ))}
                        </div>
                    </div>
                ) : accounts.length === 0 ? (
                    <Card className="text-center py-16 border-dashed border-2">
                        <div className="inline-flex p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 mb-4">
                            <Coins size={32} className="text-primary-500 dark:text-primary-400" />
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 font-medium mb-2">Aún no tienes cuentas</p>
                        <p className="text-slate-500 dark:text-slate-500 text-sm mb-6">Crea tu primera cuenta para empezar a controlar tu patrimonio.</p>
                        <Button
                            onClick={() => setIsCreateModalOpen(true)}
                            className="bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-500/20 rounded-xl"
                        >
                            <Plus size={18} className="mr-2" />
                            Nueva Cuenta
                        </Button>
                    </Card>
                ) : filteredAccounts.length === 0 ? (
                    <Card className="text-center py-12 border-dashed border-2 bg-slate-50/50 dark:bg-slate-900/10">
                        <div className="flex flex-col items-center gap-4">
                            <div className="p-4 rounded-full bg-white dark:bg-slate-800 shadow-sm border border-gray-100 dark:border-white/5">
                                <Users size={32} className="text-slate-300 dark:text-slate-600" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                    No hay cuentas {
                                        ownerFilter === 'shared' ? 'compartidas' :
                                        ownerFilter === 'mine' ? 'propias' : 'del socio'
                                    }
                                </p>
                                <p className="text-xs text-slate-400">Prueba cambiando el filtro o registra una nueva.</p>
                            </div>
                            <Button 
                                variant="ghost" 
                                onClick={() => setOwnerFilter('all')}
                                className="text-xs text-primary-600 dark:text-primary-400 font-black uppercase tracking-widest mt-2"
                            >
                                Ver todas las cuentas
                            </Button>
                        </div>
                    </Card>
                ) : (
                    <div className="space-y-10">
                        {(Object.entries(accountsByCurrency) as [CurrencyCode, Account[]][])
                            .sort(([codeA], [codeB]) => {
                                const primaryCurr = profile?.currency || 'PEN'
                                if (codeA === primaryCurr) return -1
                                if (codeB === primaryCurr) return 1
                                return codeA.localeCompare(codeB)
                            })
                            .map(([code, accts]) => {
                                const total = totalsByCurrency[code]
                                const label = getCurrencyLabel(code as CurrencyCode)
                                return (
                                    <section key={code} className="space-y-5">
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
                                            <div className="flex items-center gap-2">
                                                <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                                                    <Coins size={14} className="text-slate-600 dark:text-slate-400" />
                                                </div>
                                                <span className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                                                    {label} ({code})
                                                </span>
                                            </div>
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Total en {label}</span>
                                                <span className={`text-xl font-black tracking-tight ${total.net >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}`}>
                                                    <PrivacyMask>{formatExplicit(total.net, code as CurrencyCode)}</PrivacyMask>
                                                </span>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                            {accts.map(account => {
                                                const isShared = Boolean(account.is_shared)
                                                const isOwn = !account.user_id || !authUser?.id || account.user_id === authUser.id
                                                const owner = profiles?.find(p => p.id === account.user_id)
                                                const myName = profiles?.find(p => p.id === authUser?.id)?.full_name?.split(' ')[0] || profile?.full_name?.split(' ')[0] || 'Tú'
                                                const partnerName = profiles?.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || 'Pareja'
                                                const ownerName = isOwn ? myName : (owner?.full_name?.split(' ')[0] || partnerName)
                                                const hasPartner = Boolean(profiles && profiles.length > 1)
                                                const shouldShowOwnerBadge = mode === 'joint' || hasPartner || isShared || !isOwn
                                                return (
                                                    <CreditCard
                                                        key={account.id}
                                                        account={account}
                                                        isOwn={isOwn}
                                                        ownerName={shouldShowOwnerBadge ? ownerName : undefined}
                                                        onClick={() => handleAccountClick(account)}
                                                        onPay={isOwn || isShared ? handlePayCard : undefined}
                                                        onSetDefault={(acc) => setDefaultAccount.mutate(acc.id)}
                                                    />
                                                )
                                            })}
                                        </div>
                                    </section>
                                )
                            })}
                    </div>
                )}

                {/* Bóveda de Cuentas Compartidas en Pausa (Modo Personal) */}
                {mode === 'personal' && pausedAccounts.length > 0 && (
                    <PausedJointAccountsVault
                        accounts={pausedAccounts}
                        isLoading={isLoadingPaused}
                        onConvertClick={(acc) => setAccountToConvert(acc)}
                        onViewTransactions={(acc) => handleAccountClick(acc)}
                    />
                )}

                {!isLoading && filteredArchived.length > 0 && (
                    <div className="mt-8 space-y-4 pt-6 border-t border-slate-200 dark:border-slate-700/50">
                        <button
                            type="button"
                            onClick={() => setShowArchived(!showArchived)}
                            className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors px-1"
                        >
                            <Archive size={18} />
                            {showArchived ? 'Ocultar archivadas' : `Ver ${filteredArchived.length} cuenta${filteredArchived.length !== 1 ? 's' : ''} archivada${filteredArchived.length !== 1 ? 's' : ''}`}
                        </button>
                        {showArchived && (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                                {filteredArchived.map(account => {
                                    const isShared = Boolean(account.is_shared)
                                    const isOwn = !account.user_id || !authUser?.id || account.user_id === authUser.id
                                    const owner = profiles?.find(p => p.id === account.user_id)
                                    const ownerName = isOwn 
                                        ? (profiles?.find(p => p.id === authUser?.id)?.full_name?.split(' ')[0] || profile?.full_name?.split(' ')[0] || 'Tú') 
                                        : (owner?.full_name?.split(' ')[0] || 'Pareja')
                                    return (
                                        <div key={account.id} className="space-y-3">
                                            <CreditCard
                                                account={account}
                                                archived
                                                isOwn={isOwn}
                                                ownerName={mode === 'joint' ? ownerName : undefined}
                                                onClick={() => handleAccountClick(account)}
                                            />
                                            {(isOwn || isShared) && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="w-full border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-xl font-bold"
                                                    onClick={(e) => {
                                                        e.stopPropagation()
                                                        reactivateAccount.mutate(account.id)
                                                    }}
                                                    disabled={reactivateAccount.isPending}
                                                >
                                                    <ArchiveRestore size={16} className="mr-2" />
                                                    Reactivar cuenta
                                                </Button>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <Modal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                title="Nueva Cuenta"
            >
                <div className="p-1">
                    <AccountForm
                        onSubmit={handleCreateAccount}
                        onCancel={() => setIsCreateModalOpen(false)}
                    />
                </div>
            </Modal>

            {selectedAccount && (
                <Modal
                    isOpen={!!selectedAccount}
                    onClose={() => setSelectedAccount(null)}
                    title={`${selectedAccount.name} ${mode === 'joint' ? `(${profiles?.find(p => p.id === selectedAccount.user_id)?.full_name?.split(' ')[0] || 'Cuenta'})` : ''}`}
                >
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mb-1">Saldo Actual</p>
                                <p className="text-xl font-black text-gray-900 dark:text-white">
                                    <PrivacyMask>{formatExplicit(selectedAccount.balance, selectedAccount.currency as any)}</PrivacyMask>
                                </p>
                            </div>
                            {selectedAccount.type === 'credit' && (
                                <div className="p-4 bg-orange-50 dark:bg-orange-900/10 rounded-2xl border border-orange-100 dark:border-orange-900/20">
                                    <p className="text-xs text-orange-600 dark:text-orange-500 font-bold uppercase tracking-wider mb-1">Línea Crédito</p>
                                    <p className="text-xl font-black text-orange-700 dark:text-orange-400">
                                        <PrivacyMask>{formatExplicit(selectedAccount.credit_limit || 0, selectedAccount.currency as any)}</PrivacyMask>
                                    </p>
                                </div>
                            )}
                        </div>

                        <div>
                            <h4 className="text-sm font-bold text-gray-900 dark:text-white mb-3">Últimos Movimientos</h4>
                            <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                                {accountTransactions.length === 0 ? (
                                    <div className="text-center py-8">
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Sin movimientos recientes</p>
                                    </div>
                                ) : (
                                    accountTransactions.map(tx => {
                                        return (
                                            <div key={tx.id} className="flex justify-between items-center p-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-primary-100 dark:hover:border-primary-900/50 rounded-xl transition-all group/tx">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-2.5 rounded-xl ${tx.type === 'income' ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400'}`}>
                                                        {tx.type === 'income' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-sm font-bold text-gray-900 dark:text-white truncate max-w-[150px]">{tx.description}</p>
                                                            {mode === 'joint' && profiles && (
                                                                <span className="text-[9px] font-bold bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 px-1.5 py-0.5 rounded uppercase">
                                                                    {profiles.find(p => p.id === tx.user_id)?.full_name?.split(' ')[0] || 'Usuario'}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[10px] sm:text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                                                            {tx.created_at && (
                                                                <>
                                                                    <span className="font-semibold text-gray-400 dark:text-gray-500">{formatTimeLocal(tx.created_at)}</span>
                                                                    <span>•</span>
                                                                </>
                                                            )}
                                                            <span>{formatDate(parseDateLocal(tx.date), "d MMM, yyyy", { locale: es })}</span>
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    {(() => {
                                                        const isOwnTx = !tx.user_id || !authUser?.id || tx.user_id === authUser.id
                                                        if (!isOwnTx) {
                                                            return (
                                                                <div className="flex items-center gap-1 opacity-70 group-hover/tx:opacity-100 transition-opacity" title="Movimiento registrado por tu pareja (Solo lectura)">
                                                                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold px-1.5 py-0.5 bg-purple-50 dark:bg-purple-900/30 border border-purple-200/50 dark:border-purple-800/40 rounded">🔒 Solo lectura</span>
                                                                </div>
                                                            )
                                                        }
                                                        return (
                                                            <div className="flex items-center gap-1 opacity-0 group-hover/tx:opacity-100 transition-opacity">
                                                                <button
                                                                    type="button"
                                                                    disabled={!isTransactionDateMutable(tx.date)}
                                                                    onClick={() => {
                                                                        // Future implementation for editing in modal
                                                                    }}
                                                                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-primary-500 rounded-lg transition-colors disabled:opacity-40 disabled:pointer-events-none"
                                                                >
                                                                    <Edit2 size={14} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={!isTransactionDateMutable(tx.date)}
                                                                    onClick={() => handleDeleteTransaction(tx.id)}
                                                                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-500 rounded-lg transition-colors disabled:opacity-40 disabled:pointer-events-none"
                                                                >
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </div>
                                                        )
                                                    })()}
                                                    <div className="text-right">
                                                        <p className={`text-sm font-black ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-900 dark:text-white'}`}>
                                                            {tx.type === 'income' ? '+' : '-'}{formatExplicit(tx.amount, tx.currency as any || 'PEN')}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        </div>

                        {(() => {
                            const isShared = Boolean(selectedAccount.is_shared)
                            const isOwn = !selectedAccount.user_id || !authUser?.id || selectedAccount.user_id === authUser.id || isShared
                            const partnerProfile = profiles?.find(p => p.id === selectedAccount.user_id)
                            const ownerName = partnerProfile?.full_name?.split(' ')[0] || 'tu pareja'

                            if (!isOwn) {
                                return (
                                    <div className="pt-2">
                                        <div className="flex items-center justify-center gap-2 py-3 px-4 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-purple-700 dark:text-purple-300 text-xs font-medium">
                                            <span className="text-base">🔒</span>
                                            <span>Cuenta personal de <strong>{ownerName}</strong> (Solo lectura)</span>
                                        </div>
                                    </div>
                                )
                            }

                            return (
                                <div className="space-y-3 pt-2">
                                    {isShared && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="w-full rounded-xl h-11 font-bold border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all shadow-sm"
                                            onClick={() => {
                                                setAccountToConvert(selectedAccount)
                                                setSelectedAccount(null)
                                            }}
                                        >
                                            <Sparkles size={16} className="mr-2 text-blue-500" />
                                            Convertir a Cuenta 100% Personal
                                        </Button>
                                    )}
                                    {/* Botón Ajustar Saldo (Calibrar) */}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-full rounded-xl h-11 font-bold border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-all shadow-sm"
                                        onClick={() => {
                                            setAdjustAccount(selectedAccount)
                                            setSelectedAccount(null)
                                        }}
                                    >
                                        <Scale size={16} className="mr-2 text-amber-600 dark:text-amber-400" />
                                        Ajustar Saldo (Calibrar)
                                    </Button>

                                    <div className="flex gap-3">
                                        <Button
                                            className="flex-1 rounded-xl bg-primary-600 text-white font-bold"
                                            onClick={() => {
                                                setIsEditModalOpen(true)
                                            }}
                                        >
                                            <Edit2 size={18} className="mr-2" />
                                            Editar Cuenta
                                        </Button>
                                        <Button
                                            variant="outline"
                                            className="flex-1 rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 font-bold"
                                            onClick={() => handleDeleteAccount(selectedAccount.id)}
                                        >
                                            <Trash2 size={18} className="mr-2" />
                                            Eliminar
                                        </Button>
                                    </div>
                                </div>
                            )
                        })()}
                    </div>
                </Modal>
            )}

            <Modal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                title="Editar Cuenta"
            >
                <div className="p-1">
                    <AccountForm
                        initialData={selectedAccount || undefined}
                        onSubmit={handleUpdateAccount}
                        onCancel={() => setIsEditModalOpen(false)}
                    />
                </div>
            </Modal>

            <AdjustBalanceModal
                isOpen={!!adjustAccount}
                onClose={() => setAdjustAccount(null)}
                account={adjustAccount}
            />

            {paymentAccount && (
                <CreditCardPaymentModal
                    isOpen={!!paymentAccount}
                    onClose={() => setPaymentAccount(null)}
                    account={paymentAccount}
                    onConfirm={confirmCardPayment}
                />
            )}

            <Modal
                isOpen={isSharedDetailsOpen}
                onClose={() => {
                    setIsSharedDetailsOpen(false)
                    setSelectedSharedAccount(null)
                }}
                padding="none"
            >
                {selectedSharedAccount && (
                    <SharedAccountDetails
                        onClose={() => {
                            setIsSharedDetailsOpen(false)
                            setSelectedSharedAccount(null)
                        }}
                        account={selectedSharedAccount}
                    />
                )}
            </Modal>

            <ConvertAccountModal
                isOpen={!!accountToConvert}
                onClose={() => setAccountToConvert(null)}
                account={accountToConvert}
                onConfirm={async (accountId) => {
                    await convertToPersonal.mutateAsync(accountId)
                }}
            />
        </div>
    )
}

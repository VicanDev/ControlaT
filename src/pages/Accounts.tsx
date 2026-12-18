import { useState, useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { Plus, ArrowRightLeft, PiggyBank, Landmark, Coins } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { accountService } from '../services/accounts'
import { transactionService } from '../services/transactions'
import { CreditCard } from '../components/accounts/CreditCard'
import { AccountForm } from '../components/accounts/AccountForm'
import { SharedAccountDetails } from '../components/accounts/SharedAccountDetails'
import { CreditCardPaymentModal } from '../components/accounts/CreditCardPaymentModal'
import { AccountTransferModal } from '../components/accounts/AccountTransferModal'
import { AccountCardSkeleton } from '../components/skeletons/AccountCardSkeleton'
import { SkeletonStats } from '../components/ui/Skeleton'
import type { Account, Transaction } from '../types'
import type { CurrencyCode } from '../types'
import { parseDateLocal, formatTimeLocal } from '../utils/dateParser'
import { isTransactionDateMutable, transactionMutationWindowHint } from '@/utils/transactionMutationWindow'
import { useProfile } from '../context/ProfileContext'
import { useAccountProfiles } from '../hooks/useJointAccount'
import { sharedAccountsService } from '../services/sharedAccountsService'
import { useQueryClient } from '@tanstack/react-query'
import { useAccounts } from '../hooks/useAccounts'
import type { SharedAccount } from '../types/jointAccount'
import { TransactionForm } from '../components/transactions/TransactionForm'
import { Edit2, Trash2, HelpCircle, Archive, ArchiveRestore, Sparkles, Scale } from 'lucide-react'
import { InfoBadge } from '../components/ui/InfoBadge'
import { getCurrencyLabel } from '../utils/currencyLabels'
import { isIOS } from '../utils/device'
import { useWorld } from '@/context/WorldContext'
import { useCurrency } from '../context/CurrencyContext'
import { useAuth } from '../context/AuthContext'
import { toast } from 'react-hot-toast'
import { Modal } from '../components/ui/Modal'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { formatDate } from 'date-fns'
import { es } from 'date-fns/locale'
import { ConvertAccountModal } from '../components/accounts/ConvertAccountModal'
import { AdjustBalanceModal } from '../components/accounts/AdjustBalanceModal'
import { PausedJointAccountsVault } from '../components/accounts/PausedJointAccountsVault'
import { cn } from '@/lib/utils'

/** Redondeo bancario: centavos exactos (Math.round(x * 100) / 100) */
function roundToCent(amount: number): number {
    return Math.round(amount * 100) / 100
}

export default function Accounts() {
    const { formatExplicit } = useCurrency()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const { user: authUser } = useAuth()
    const { mode } = useWorld()
    const { accounts = [], archivedAccounts = [], pausedAccounts = [], isLoading, isLoadingPaused, reactivateAccount, setDefaultAccount, convertToPersonal } = useAccounts(mode)
    const queryClient = useQueryClient()
    const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)
    const [accountToConvert, setAccountToConvert] = useState<Account | null>(null)
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
    const [isEditModalOpen, setIsEditModalOpen] = useState(false)
    const [selectedSharedAccount, setSelectedSharedAccount] = useState<SharedAccount | null>(null)
    const [isSharedDetailsOpen, setIsSharedDetailsOpen] = useState(false)
    const [accountTransactions, setAccountTransactions] = useState<Transaction[]>([])
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
    const [paymentAccount, setPaymentAccount] = useState<Account | null>(null)
    const [adjustAccount, setAdjustAccount] = useState<Account | null>(null)
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false)
    const [showArchived, setShowArchived] = useState(false)
    const [accountFilter, setAccountFilter] = useState<'all' | 'mine' | 'joint' | 'partner'>('all')

    const location = useLocation()

    useEffect(() => {
        if (location.state?.openCreateModal) {
            setIsCreateModalOpen(true)
            window.history.replaceState({}, document.title)
        }
        // Carga diferida: invalidar cuentas tras primer paint. iOS PWA: sin requestIdleCallback apretado + no invalidar si sigue en hidden.
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
        }
        if (isIOS()) {
            const t = setTimeout(run, 400)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [queryClient, location.state?.openCreateModal])

    // Mundo global
    useEffect(() => {
        setSelectedAccount(null)
        setSelectedSharedAccount(null)
        setIsSharedDetailsOpen(false)
    }, [mode])

    // Nombres Propios para Filtros
    const { userFirstName, partnerFirstName } = useMemo(() => {
        const rawUser = profile?.full_name?.trim() || (authUser?.user_metadata as { full_name?: string } | undefined)?.full_name?.trim()
        const userFirst = rawUser ? rawUser.split(/\s+/)[0] : 'Usuario'
        
        const partner = profiles?.find(p => p.id !== authUser?.id)
        const partnerFirst = partner?.full_name ? partner.full_name.trim().split(/\s+/)[0] : 'Pareja'

        return {
            userFirstName: userFirst.charAt(0).toUpperCase() + userFirst.slice(1).toLowerCase(),
            partnerFirstName: partnerFirst.charAt(0).toUpperCase() + partnerFirst.slice(1).toLowerCase()
        }
    }, [profiles, authUser?.id, profile?.full_name, authUser?.user_metadata])

    useEffect(() => {
        if (mode !== 'joint' || !authUser?.id) return
        accountService.resetMyAccountsToPersonal()
            .then((changed) => {
                if (changed) {
                    queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                }
            })
            .catch(() => {}) // Silencioso
    }, [mode, authUser?.id, queryClient])

    // Load transactions when account is selected
    useEffect(() => {
        if (selectedAccount) {
            loadAccountTransactions(selectedAccount.id)
        } else {
            setAccountTransactions([])
        }
    }, [selectedAccount])

    // iOS PWA: al volver al foco con una cuenta abierta, refrescar movimientos del panel (evita lista vacía / datos viejos)
    useEffect(() => {
        if (!isIOS() || !selectedAccount) return
        const accountId = selectedAccount.id
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void transactionService.getTransactionsByAccount(accountId).then(setAccountTransactions).catch(console.error)
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [selectedAccount?.id])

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
            // Refresh everything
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
                // Internal Transfer
                await transactionService.createTransfer({
                    fromAccountId,
                    toAccountId: paymentAccount.id,
                    amount,
                    description: `Pago Tarjeta: ${paymentAccount.name}`,
                    date,
                    currency: paymentAccount.currency || 'PEN',
                    exchangeRate: 1 // Assuming 1:1 for now or same currency
                })
            } else {
                // External Payment (Income Only)
                await transactionService.addTransaction({
                    account_id: paymentAccount.id,
                    amount,
                    type: 'income',
                    description: `Pago Tarjeta (Externo): ${paymentAccount.name}`,
                    date,
                    currency: paymentAccount.currency || 'PEN',
                    exchange_rate: 1,
                    user_id: authUser?.id || '',
                    category_id: null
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

    const handleConfirmTransfer = async (fromAccountId: string, toAccountId: string, amount: number, description: string, date: string) => {
        try {
            const fromAccount = accounts.find((a: Account) => a.id === fromAccountId)
            const toAccount = accounts.find((a: Account) => a.id === toAccountId)

            if (!fromAccount || !toAccount) {
                toast.error('Cuentas no encontradas')
                return
            }

            await transactionService.createTransfer({
                fromAccountId,
                toAccountId,
                amount,
                description,
                date,
                currency: fromAccount.currency || 'PEN',
                exchangeRate: 1 // The service handles conversion internally
            })

            toast.success('Transferencia realizada exitosamente')
            setIsTransferModalOpen(false)
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
        } catch (error) {
            console.error(error)
            toast.error('Error al realizar la transferencia')
        }
    }

    const handleCreateAccount = async (data: any) => {
        try {
            await accountService.createAccount(data)
            toast.success('Cuenta creada exitosamente')
            setIsCreateModalOpen(false)
            queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
        } catch (error) {
            console.error(error)
            toast.error('Error al crear la cuenta')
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
            queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
            queryClient.invalidateQueries({ queryKey: ['finance-overview'] })
        } catch (error) {
            console.error(error)
            toast.error('Error al actualizar la cuenta')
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

    // Filter accounts based on property (Joint Mode focus)
    const filteredAccounts = accounts.filter(acc => {
        if (mode === 'personal' || accountFilter === 'all') return true
        const isJoint = Boolean(acc.is_shared)
        if (accountFilter === 'joint') return isJoint
        if (accountFilter === 'mine') return acc.user_id === authUser?.id && !isJoint
        if (accountFilter === 'partner') return acc.user_id !== authUser?.id && !isJoint
        return true
    })

    const sortedFilteredAccounts = useMemo(() => {
        return sortAccountsHierarchical(filteredAccounts, authUser?.id, profile?.currency || 'PEN')
    }, [filteredAccounts, authUser?.id, profile?.currency])

    const filteredArchived = archivedAccounts.filter(acc => {
        if (mode === 'personal' || accountFilter === 'all') return true
        const isJoint = Boolean((acc as any).is_shared)
        if (accountFilter === 'joint') return isJoint
        if (accountFilter === 'mine') return acc.user_id === authUser?.id && !isJoint
        if (accountFilter === 'partner') return acc.user_id !== authUser?.id && !isJoint
        return true
    })

    // Agrupación por moneda (rigor bancario: cada divisa es una bolsa independiente)
    const accountsByCurrency = useMemo(() => {
        return sortedFilteredAccounts.reduce((acc: Record<CurrencyCode, Account[]>, account: Account) => {
            const code = (account.currency || 'PEN') as CurrencyCode
            if (!acc[code]) acc[code] = []
            acc[code].push(account)
            return acc
        }, {} as Record<CurrencyCode, Account[]>)
    }, [sortedFilteredAccounts])

    // Totales por moneda con redondeo exacto al centavo (Math.round(x*100)/100)
    const totalsByCurrency = Object.entries(accountsByCurrency).reduce(
        (acc: Record<CurrencyCode, { assets: number; liabilities: number; net: number }>,
            [code, accts]: [string, Account[]]) => {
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
            acc[code as CurrencyCode] = {
                assets,
                liabilities,
                net: roundToCent(assets - liabilities),
            }
            return acc
        },
        {} as Record<CurrencyCode, { assets: number; liabilities: number; net: number }>
    )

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
        // Abrir modal inmediatamente (0ms delay) para excelente respuesta visual
        setSelectedAccount(account)

        if (typeof account.is_shared === 'boolean' && account.is_shared) {
            sharedAccountsService.getSharedAccountById(account.id)
                .then(({ data }) => {
                    if (data) {
                        setSelectedSharedAccount(data)
                        setIsSharedDetailsOpen(true)
                        setSelectedAccount(null)
                    }
                })
                .catch(err => {
                    console.error('Error cargando detalles compartidos:', err)
                })
        }
    }

    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-0 pb-24">
            {/* --- HEADER TITLE SECTION --- */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-2">
                        <div className="p-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                            <Landmark className="text-blue-600 dark:text-blue-400" size={22} />
                        </div>
                        Cuentas y Tarjetas
                        <InfoBadge
                            title="Tus Cuentas y Tarjetas"
                            description="El centro de control de tu patrimonio, donde puedes ver de dónde viene y a dónde va tu dinero."
                            bulletPoints={[
                                "Cuentas de Liquidez: Efectivo, tarjetas de débito y billeteras digitales (dinero disponible).",
                                "Tarjetas de Crédito: Monitorea tus deudas y fechas de pago (dinero prestado).",
                                "Cuentas de Ahorro: Dinero reservado que no planeas gastar en el día a día.",
                                "Transferencias Internas: Mueve dinero entre tus cuentas sin que afecte tus ingresos o gastos reales."
                            ]}
                            icon={HelpCircle}
                            className="mt-1"
                        />
                    </h1>
                    <p className="text-gray-400 dark:text-gray-500 text-sm mt-0.5">
                        Tus saldos y patrimonio centralizados en un solo lugar. 💳
                    </p>
                </div>
            </div>

            {/* --- SMART CONTROL BAR (Unified Toolbar) --- */}
            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl p-3 rounded-2xl border border-gray-100 dark:border-white/5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    {/* Account Filters - Only in Joint Mode */}
                    {mode === 'joint' && !showArchived ? (
                        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-gray-50/50 dark:bg-slate-800/50 rounded-xl border border-gray-100 dark:border-white/5">
                            {[
                                { id: 'all', label: 'Todo' },
                                { id: 'mine', label: userFirstName },
                                { id: 'joint', label: 'Compartidas' },
                                { id: 'partner', label: partnerFirstName },
                            ].map((f) => (
                                <button
                                    key={f.id}
                                    onClick={() => setAccountFilter(f.id as any)}
                                    className={cn(
                                        "px-4 py-1.5 rounded-lg text-xs font-bold transition-all",
                                        accountFilter === f.id
                                            ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm border border-blue-100 dark:border-blue-900/30"
                                            : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                                    )}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="hidden sm:block" />
                    )}

                    <div className="flex gap-2 w-full sm:w-auto">
                        <Button
                            onClick={() => setIsCreateModalOpen(true)}
                            className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 rounded-xl py-5 sm:py-2 text-sm font-bold"
                        >
                            <Plus size={18} className="mr-2" />
                            Nueva
                        </Button>

                        <Button
                            onClick={() => setIsTransferModalOpen(true)}
                            variant="outline"
                            className="flex-1 sm:flex-none border-gray-200 dark:border-white/10 rounded-xl py-5 sm:py-2 text-sm font-bold bg-white dark:bg-slate-800"
                        >
                            <ArrowRightLeft size={16} className="mr-2" />
                            Transferir
                        </Button>
                    </div>
                </div>
            </div>

            {/* En esta página no mostramos el carrusel: las cuentas aparecen solo en la lista por moneda (totales + cards clicables), sin redundancia. */}
            {/* AccountBalanceHeader se usa en Movimientos y Deudas como contexto rápido de saldos. */}

            {/* Bloques segregados por moneda (rigor bancario: bolsas independientes) */}
            {isLoading ? (
                <>
                    <div className="space-y-2 animate-pulse">
                        <div className="h-4 w-32 bg-gray-200 dark:bg-slate-700 rounded" />
                        <SkeletonStats />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                            <AccountCardSkeleton key={i} />
                        ))}
                    </div>
                </>
            ) : filteredAccounts.length === 0 ? (
                <div className="text-center py-16 bg-slate-50/50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
                    <div className="inline-flex p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 mb-4">
                        <Coins size={32} className="text-blue-500 dark:text-blue-400" />
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 font-medium mb-2">Aún no tienes cuentas</p>
                    <p className="text-slate-500 dark:text-slate-500 text-sm mb-6">Crea tu primera cuenta para empezar a controlar tu patrimonio.</p>
                    <Button
                        onClick={() => setIsCreateModalOpen(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20 rounded-xl"
                    >
                        <Plus size={18} className="mr-2" />
                        Crear primera cuenta
                    </Button>
                </div>
            ) : (
                <div className="space-y-10">
                    {Object.entries(accountsByCurrency)
                        .sort(([codeA], [codeB]) => {
                            const primaryCurr = profile?.currency || 'PEN'
                            if (codeA === primaryCurr) return -1
                            if (codeB === primaryCurr) return 1
                            return codeA.localeCompare(codeB)
                        })
                        .map(([code, accts]) => {
                            const total = totalsByCurrency[code as CurrencyCode]
                            const label = getCurrencyLabel(code as CurrencyCode)
                            return (
                                <section key={code} className="space-y-4">
                                    {/* Encabezado del bloque: Total en [Moneda] */}
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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

                                    {/* Grid de cuentas de esta moneda */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {accts.map(account => {
                                            const isShared = Boolean(account.is_shared)
                                            const isOwn = !account.user_id || !authUser?.id || account.user_id === authUser.id
                                            const owner = profiles?.find(p => p.id === account.user_id)
                                            const myName = profiles?.find(p => p.id === authUser?.id)?.full_name?.split(' ')[0] || userFirstName || 'Tú'
                                            const partnerName = profiles?.find(p => p.id !== authUser?.id)?.full_name?.split(' ')[0] || partnerFirstName || 'Pareja'
                                            const ownerName = isOwn ? myName : (owner?.full_name?.split(' ')[0] || partnerName)
                                            const hasPartner = Boolean(partnerFirstName || (profiles && profiles.length > 1))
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

            {/* Cuentas archivadas */}
            {!isLoading && filteredArchived.length > 0 && (
                <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-700">
                    <button
                        type="button"
                        onClick={() => setShowArchived(!showArchived)}
                        className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                        <Archive size={18} />
                        {showArchived ? 'Ocultar archivadas' : `Ver ${filteredArchived.length} cuenta${filteredArchived.length !== 1 ? 's' : ''} archivada${filteredArchived.length !== 1 ? 's' : ''}`}
                    </button>
                    {showArchived && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredArchived.map(account => {
                                const isShared = Boolean(account.is_shared)
                                const isOwn = !account.user_id || !authUser?.id || account.user_id === authUser.id
                                const owner = profiles?.find(p => p.id === account.user_id)
                                const ownerName = isOwn 
                                    ? (profiles?.find(p => p.id === authUser?.id)?.full_name?.split(' ')[0] || userFirstName || 'Tú') 
                                    : (owner?.full_name?.split(' ')[0] || partnerFirstName || 'Pareja')
                                return (
                                    <div key={account.id} className="space-y-2">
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
                                                className="w-full border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-xl"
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

            {/* Nota de rigor bancario */}
            {!isLoading && filteredAccounts.length > 0 && (
                <div className="flex items-center gap-2 px-1 pt-4">
                    <div className="h-2 w-2 rounded-full bg-emerald-500" />
                    <p className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                        Cada moneda es una bolsa independiente. Totales exactos al centavo.
                    </p>
                </div>
            )}

            {/* Banner motivacional (sutil) */}
            {!isLoading && (
                <div className="bg-blue-600/5 border border-blue-500/10 rounded-2xl p-4 flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-blue-600/10 flex items-center justify-center shrink-0">
                        <PiggyBank size={20} className="text-blue-500 dark:text-blue-400" />
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 text-sm">
                        Registra <span className="font-semibold text-slate-700 dark:text-slate-300">Cuentas</span> y <span className="font-semibold text-slate-700 dark:text-slate-300">Efectivo</span> para un patrimonio claro.
                    </p>
                </div>
            )}



            {/* Create Account Modal */}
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

            {/* Account Details Modal */}
            {
                selectedAccount && (
                    <Modal
                        isOpen={!!selectedAccount}
                        onClose={() => setSelectedAccount(null)}
                        title={`${selectedAccount.name} ${mode === 'joint' ? `(${profiles?.find(p => p.id === selectedAccount.user_id)?.full_name?.split(' ')[0] || 'Cuenta'})` : ''}`}
                    >
                        <div className="space-y-4">
                            {/* Header Stats */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                                    <p className="text-xs text-blue-600 dark:text-blue-400 font-bold uppercase">Saldo Actual</p>
                                    <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">
                                        <PrivacyMask>{formatExplicit(selectedAccount.balance, selectedAccount.currency as any)}</PrivacyMask>
                                    </p>
                                </div>
                                {selectedAccount.type === 'credit' && (
                                    <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl">
                                        <p className="text-xs text-red-600 dark:text-red-400 font-bold uppercase">Línea Crédito</p>
                                        <p className="text-xl font-bold text-gray-900 dark:text-white mt-1">
                                            <PrivacyMask>{formatExplicit(selectedAccount.credit_limit || 0, selectedAccount.currency as any)}</PrivacyMask>
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Transactions List */}
                            <div>
                                <h4 className="text-sm font-bold text-gray-500 mb-3">Últimos Movimientos</h4>
                                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                                    {accountTransactions.length === 0 ? (
                                        <p className="text-xs text-center text-gray-400 py-4">Sin movimientos recientes</p>
                                    ) : (
                                        accountTransactions.map(tx => {
                                            const isDifferentCurrency = tx.currency && tx.currency !== selectedAccount.currency
                                            return (
                                                <div key={tx.id} className="flex justify-between items-center p-2 hover:bg-gray-50 dark:hover:bg-slate-800 rounded-lg transition-colors group/tx">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`p-2 rounded-full ${tx.type === 'income' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                                                            {tx.type === 'income' ? <ArrowRightLeft className="rotate-90" size={14} /> : <ArrowRightLeft className="-rotate-90" size={14} />}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-[150px]">{tx.description}</p>
                                                                {mode === 'joint' && profiles && (
                                                                    <span className="text-[9px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded uppercase">
                                                                         {profiles.find(p => p.id === tx.user_id)?.full_name?.split(' ')[0] || 'Usuario'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-[10px] text-gray-500">
                                                                    {formatDate(parseDateLocal(tx.date), "d MMM, yyyy", { locale: es })}
                                                                    {tx.created_at && <span className="text-gray-400 ml-1">· {formatTimeLocal(tx.created_at)}</span>}
                                                                </p>
                                                                {isDifferentCurrency && (
                                                                    <span className="text-[9px] font-bold text-blue-500 bg-blue-50 dark:bg-blue-900/20 px-1 rounded">
                                                                        {tx.currency} @ {tx.exchange_rate}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        {/* Quick Actions on Hover */}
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
                                                                            if (!isTransactionDateMutable(tx.date)) {
                                                                                toast.error(transactionMutationWindowHint())
                                                                                return
                                                                            }
                                                                            setEditingTransaction(tx)
                                                                        }}
                                                                        className="p-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 rounded-md transition-colors disabled:opacity-40 disabled:pointer-events-none"
                                                                        title="Editar"
                                                                    >
                                                                        <Edit2 size={12} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={!isTransactionDateMutable(tx.date)}
                                                                        onClick={() => handleDeleteTransaction(tx.id)}
                                                                        className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 rounded-md transition-colors disabled:opacity-40 disabled:pointer-events-none"
                                                                        title="Eliminar"
                                                                    >
                                                                        <Trash2 size={12} />
                                                                    </button>
                                                                </div>
                                                            )
                                                        })()}
                                                        <div className="text-right">
                                                            <p className={`text-sm font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-gray-900 dark:text-white'}`}>
                                                                {tx.type === 'income' ? '+' : '-'}{formatExplicit(tx.amount, tx.currency as any || 'PEN')}
                                                            </p>
                                                            {isDifferentCurrency && (
                                                                <p className="text-[9px] text-slate-400 font-medium italic">
                                                                    ≈ {formatExplicit(tx.amount * (tx.exchange_rate || 1), selectedAccount.currency as any)}
                                                                </p>
                                                            )}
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
                                const ownerName = partnerProfile?.full_name?.split(' ')[0] || partnerFirstName || 'tu pareja'

                                if (!isOwn) {
                                    return (
                                        <div className="pt-2 space-y-3">
                                            <div className="flex items-center justify-center gap-2 py-3 px-4 bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/50 dark:border-purple-800/40 rounded-xl text-purple-700 dark:text-purple-300 text-xs font-medium">
                                                <span className="text-base">🔒</span>
                                                <span>Cuenta personal de <strong>{ownerName}</strong> (Solo lectura)</span>
                                            </div>
                                            <Button variant="ghost" className="w-full rounded-xl h-10 font-bold" onClick={() => setSelectedAccount(null)}>Cerrar</Button>
                                        </div>
                                    )
                                }

                                return (
                                    <div className="pt-2 space-y-3">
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
                                        <div className="flex justify-between gap-3">
                                            <Button
                                                variant="outline"
                                                className="flex-1 rounded-xl h-10 font-bold border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-white/5"
                                                onClick={() => setIsEditModalOpen(true)}
                                            >
                                                <Edit2 size={14} className="mr-2" />
                                                Editar Cuenta
                                            </Button>
                                            <Button
                                                variant="outline"
                                                className="flex-none rounded-xl h-10 w-10 p-0 border-red-200 dark:border-red-900/30 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                onClick={() => handleDeleteAccount(selectedAccount.id)}
                                                title="Eliminar Cuenta"
                                            >
                                                <Trash2 size={16} />
                                            </Button>
                                            <Button variant="ghost" className="rounded-xl h-10 font-bold" onClick={() => setSelectedAccount(null)}>Cerrar</Button>
                                        </div>
                                    </div>
                                )
                            })()}
                        </div>
                    </Modal>
                )
            }







            {/* Edit Account Modal */}
            <Modal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                title="Editar Cuenta"
            >
                {selectedAccount && (
                    <div className="p-1">
                        <AccountForm
                            initialData={selectedAccount}
                            onSubmit={handleUpdateAccount}
                            onCancel={() => setIsEditModalOpen(false)}
                            onDelete={() => handleDeleteAccount(selectedAccount.id)}
                        />
                    </div>
                )}
            </Modal>

            {/* Shared Account Details Modal */}
            <Modal
                isOpen={isSharedDetailsOpen}
                onClose={() => setIsSharedDetailsOpen(false)}
                title="" // Custom Header in component
            >
                {selectedSharedAccount && (
                    <div className="-m-6 h-[85vh]">
                        <SharedAccountDetails
                            account={selectedSharedAccount}
                            onClose={() => setIsSharedDetailsOpen(false)}
                        />
                    </div>
                )}
            </Modal>


            {/* Edit Transaction Modal */}
            <Modal
                isOpen={!!editingTransaction}
                closeOnBackdropClick={false}
                onClose={() => setEditingTransaction(null)}
                title="Editar Transacción"
                maxWidth="4xl"
            >
                {editingTransaction && (
                    <div className="p-1">
                        <TransactionForm
                            initialData={{
                                ...editingTransaction,
                                amount: Number(editingTransaction.amount),
                                date: editingTransaction.date,
                                currency: editingTransaction.currency || 'PEN',
                                exchange_rate: editingTransaction.exchange_rate || 1
                            }}
                                onSuccess={() => {
                                setEditingTransaction(null)
                                if (selectedAccount) loadAccountTransactions(selectedAccount.id)
                                queryClient.invalidateQueries({ queryKey: ['accounts'], exact: false })
                                queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
                                queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
                            }}
                            onCancel={() => setEditingTransaction(null)}
                        />
                    </div>
                )}
            </Modal>



            <AdjustBalanceModal
                isOpen={!!adjustAccount}
                onClose={() => setAdjustAccount(null)}
                account={adjustAccount}
            />

            <CreditCardPaymentModal
                isOpen={!!paymentAccount}
                onClose={() => setPaymentAccount(null)}
                account={paymentAccount}
                onConfirm={confirmCardPayment}
            />

            <AccountTransferModal
                isOpen={isTransferModalOpen}
                onClose={() => setIsTransferModalOpen(false)}
                onConfirm={handleConfirmTransfer}
            />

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

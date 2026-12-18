
import { useEffect, useState, useRef, useMemo } from 'react'
import type { Account } from '../../types'
import { CreditCard, Wallet, Landmark, PiggyBank, Check, ChevronDown } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'
import { useAuth } from '../../context/AuthContext'
import { useWorld } from '@/context/WorldContext'
import { useAccountProfiles } from '@/hooks/useJointAccount'
import { useAccounts } from '@/hooks/useAccounts'

interface AccountSelectorProps {
    value: string // account_id
    onChange: (accountId: string) => void
    error?: boolean
    /** @deprecated Usa `scope` */
    onlyPersonal?: boolean
    /** Alcance de cuentas visibles en el selector */
    scope?: 'all' | 'mine' | 'mine_or_shared',
    /** Tipos de cuenta permitidos (ej: ['savings', 'debit', 'cash']) */
    allowedTypes?: Account['type'][]
}

export function AccountSelector({ value, onChange, error, onlyPersonal, scope = 'all', allowedTypes }: AccountSelectorProps) {
    const { mode } = useWorld()
    const { user } = useAuth()
    const { data: profiles } = useAccountProfiles(user?.id)
    const { formatExplicit } = useCurrency()
    const { accounts: allAccountsRaw, isLoading } = useAccounts()
    
    // Deduplicación estricta por ID y filtrado de cuentas eliminadas / inactivas
    const accounts = useMemo(() => {
        const uniqueMap = new Map<string, Account>()
        for (const acc of allAccountsRaw) {
            if (!acc || acc.is_active === false) continue
            if (!uniqueMap.has(acc.id)) {
                uniqueMap.set(acc.id, acc)
            }
        }

        let filtered = Array.from(uniqueMap.values())
        const effectiveScope: AccountSelectorProps['scope'] = onlyPersonal ? 'mine' : scope

        if (mode === 'personal') {
            // En modo personal, estrictamente solo cuentas propias del usuario actual
            if (user) {
                filtered = filtered.filter((acc: Account) => acc.user_id === user.id)
            }
        } else {
            // En modo mancomunado (joint)
            if (user && effectiveScope === 'mine') {
                filtered = filtered.filter((acc: Account) => acc.user_id === user.id)
            } else if (user && effectiveScope === 'mine_or_shared') {
                filtered = filtered.filter((acc: Account) => acc.user_id === user.id || acc.is_shared)
            }
        }

        if (allowedTypes && allowedTypes.length > 0) {
            filtered = filtered.filter((acc: Account) => allowedTypes.includes(acc.type))
        }
        return filtered
    }, [allAccountsRaw, mode, user, onlyPersonal, scope, allowedTypes])

    const loading = isLoading
    const [isOpen, setIsOpen] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)

    // Selección inicial y auto-reparación si la cuenta seleccionada fue eliminada
    useEffect(() => {
        if (!loading && accounts.length > 0) {
            const exists = value && accounts.some((a: Account) => a.id === value)
            if (!exists) {
                const defaultAcc = accounts.find((a: Account) => a.is_default && (mode !== 'personal' || a.user_id === user?.id))
                    || accounts.find((a: Account) => a.name === 'Billetera Principal')
                    || accounts[0]
                if (defaultAcc) {
                    onChange(defaultAcc.id)
                }
            }
        } else if (!loading && accounts.length === 0 && value) {
            onChange('')
        }
    }, [loading, value, accounts, onChange, mode, user?.id])


    // Handle click outside to close
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside)
            document.addEventListener('touchstart', handleClickOutside)
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside)
            document.removeEventListener('touchstart', handleClickOutside)
        }
    }, [isOpen])

    const selectedAccount = accounts.find((a: Account) => a.id === value)

    const getIcon = (type: Account['type']) => {
        switch (type) {
            case 'credit': return <CreditCard size={16} />
            case 'debit': return <Landmark size={16} />
            case 'savings': return <PiggyBank size={16} />
            default: return <Wallet size={16} />
        }
    }

    if (loading) return <div className="h-14 bg-gray-100 dark:bg-slate-800 rounded-xl animate-pulse" />

    // Determine background style for selected item
    const getBgStyle = (acc: Account) => {
        if (!acc.color) return {}
        if (acc.color.startsWith('#')) return { backgroundColor: acc.color }
        return { background: acc.color }
    }

    // Helper: dynamic owner names (solo activo si hay pareja Y estamos en modo joint)
    const isJointWithPartner = Boolean(profiles && profiles.length > 1 && mode === 'joint')
    const myFirstName = profiles?.find(p => p.id === user?.id)?.full_name?.trim()?.split(' ')[0]
        || (user?.user_metadata as any)?.full_name?.trim()?.split(' ')[0]
        || 'Tú'
    const partnerFirstName = profiles?.find(p => p.id !== user?.id)?.full_name?.trim()?.split(' ')[0]
        || 'Socio'

    const getOwnerLabel = (account: Account) => {
        if (!isJointWithPartner) return ''
        if (account.is_shared) return '(Compartida)'
        if (user && account.user_id === user.id) return `(${myFirstName})`
        const ownerProfile = profiles?.find(p => p.id === account.user_id)
        return `(De ${ownerProfile?.full_name?.trim()?.split(' ')[0] || partnerFirstName})`
    }

    const selectedOwnerLabel = selectedAccount ? getOwnerLabel(selectedAccount) : ''

    return (
        <div className="relative" ref={containerRef}>
            <label className="block text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5 px-1">
                Cuenta / Medio de Pago
            </label>

            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                    error 
                        ? 'border-red-500 bg-red-50/50 dark:bg-red-950/20' 
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:bg-slate-100/50 dark:hover:bg-slate-800/50'
                }`}
            >
                {selectedAccount ? (
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                            className="h-8 w-10 rounded-md shadow-sm flex items-center justify-center text-white relative overflow-hidden shrink-0"
                            style={getBgStyle(selectedAccount)}
                        >
                            <div className="absolute inset-0 bg-black/10" />
                            <div className="relative z-10 scale-90">{getIcon(selectedAccount.type)}</div>
                        </div>
                        <div className="text-left min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {selectedAccount.name} {selectedOwnerLabel && (
                                    <span className="text-[10px] font-normal opacity-60 ml-1 italic">
                                        {selectedOwnerLabel}
                                    </span>
                                )}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono font-bold">
                                {formatExplicit(selectedAccount.balance, selectedAccount.currency)}
                            </p>
                        </div>
                    </div>
                ) : (
                    <span className="text-xs text-slate-400 font-medium">Seleccionar cuenta / medio de pago...</span>
                )}
                <ChevronDown size={16} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto p-1.5 custom-scrollbar">
                    {(() => {
                        const renderItem = (account: Account) => {
                            const itemOwnerLabel = getOwnerLabel(account)
                            return (
                                <button
                                    key={account.id}
                                    type="button"
                                    onClick={() => {
                                        onChange(account.id)
                                        setIsOpen(false)
                                    }}
                                    className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors text-left ${
                                        value === account.id 
                                            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold' 
                                             : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                                    }`}
                                >
                                    <div
                                        className="h-9 w-12 rounded-md shadow-sm flex items-center justify-center text-white relative overflow-hidden shrink-0"
                                        style={getBgStyle(account)}
                                    >
                                        <div className="absolute inset-0 bg-black/10" />
                                        <div className="relative z-10 scale-90">{getIcon(account.type)}</div>
                                    </div>
                                    <div className="flex-1 text-left">
                                        <p className={`text-sm font-bold ${value === account.id ? 'text-blue-700 dark:text-blue-400' : 'text-gray-700 dark:text-gray-200'}`}>
                                            {account.name} {itemOwnerLabel && (
                                                <span className="text-[10px] font-normal opacity-60 ml-1 italic">
                                                    {itemOwnerLabel}
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-[10px] text-gray-500 dark:text-gray-400">
                                            {account.type.toUpperCase()} • {formatExplicit(account.balance, account.currency)}
                                        </p>
                                    </div>
                                    {value === account.id && <Check size={16} className="text-blue-600" />}
                                </button>
                            )
                        }

                        // Si es usuario soltero o está en modo personal, no dividimos por dueño
                        if (!isJointWithPartner) {
                            return (
                                <>
                                    <div className="px-2 pt-1 pb-1">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
                                            Mis Cuentas
                                        </p>
                                    </div>
                                    {accounts.map(renderItem)}
                                </>
                            )
                        }

                        const shared = accounts.filter((a: Account) => a.is_shared)
                        const mine = accounts.filter((a: Account) => !a.is_shared && a.user_id === user?.id)
                        const other = accounts.filter((a: Account) => !a.is_shared && a.user_id !== user?.id)

                        const hasShared = shared.length > 0
                        const hasMine = mine.length > 0

                        return (
                            <>
                                {hasShared && (
                                    <div className="px-2 pt-1 pb-1">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600/80 dark:text-indigo-300/80">
                                            Compartidas
                                        </p>
                                    </div>
                                )}
                                {shared.map(renderItem)}

                                {hasShared && hasMine && <div className="h-px my-2 bg-gray-100 dark:bg-white/5" />}

                                {hasMine && (
                                    <div className="px-2 pt-1 pb-1">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
                                            Cuentas de {myFirstName}
                                        </p>
                                    </div>
                                )}
                                {mine.map(renderItem)}

                                {/* Cuentas del socio en modo mancomunado */}
                                {other.length > 0 && (
                                    <>
                                        <div className="h-px my-2 bg-gray-100 dark:bg-white/5" />
                                        <div className="px-2 pt-1 pb-1">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
                                                Cuentas de {partnerFirstName}
                                            </p>
                                        </div>
                                        {other.map(renderItem)}
                                    </>
                                )}
                            </>
                        )
                    })()}
                    {accounts.length === 0 && (
                        <div className="p-4 text-center text-gray-500 text-sm">
                            No se encontraron cuentas.
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

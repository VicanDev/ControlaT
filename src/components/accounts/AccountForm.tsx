
import { useMemo, useState } from 'react'
import { Button } from '../ui/Button'
import { useCurrency, getCurrencySymbol, type CurrencyCode } from '../../context/CurrencyContext'
import type { Account } from '../../types'
import { CreditCard, Wallet, Landmark, PiggyBank, Check, Trash2, Users, Info } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { useWorld } from '@/context/WorldContext'
import { cn } from '@/lib/utils'


interface AccountFormProps {
    initialData?: Partial<Account>
    onSubmit: (data: any) => Promise<void>
    onCancel: () => void
    onDelete?: () => void
}

const ACCOUNT_TYPES = [
    { id: 'debit', name: 'Débito / Cuenta de Ahorros', icon: Landmark, description: 'Para gastos diarios y ahorros.' },
    { id: 'credit', name: 'Tarjeta de Crédito', icon: CreditCard, description: 'Maneja ciclo de facturación y pagos.' },
    { id: 'cash', name: 'Efectivo', icon: Wallet, description: 'Dinero físico en mano.' },
    { id: 'savings', name: 'Fondo de Ahorro / Meta', icon: PiggyBank, description: 'Dinero guardado para objetivos.' },
]

const COLORS = [
    '#1e293b', // Slate 800 (Black)
    '#2563eb', // Blue 600
    '#dc2626', // Red 600
    '#059669', // Emerald 600
    '#d97706', // Amber 600
    '#7c3aed', // Violet 600
    '#db2777', // Pink 600
    '#4b5563', // Gray 600 (Platinum)
    '#0ea5e9', // Sky 500
    '#06b6d4', // Cyan 500
    '#14b8a6', // Teal 500
    '#f97316', // Orange 500
    '#84cc16', // Lime 500
    '#fb7185', // Rose 400
    'linear-gradient(135deg, #FFD700 0%, #FDB931 100%)', // Gold
]

export const CURRENCY_OPTIONS: { value: CurrencyCode; label: string }[] = [
    { value: 'PEN', label: 'PEN (S/)' },
    { value: 'USD', label: 'USD ($)' },
    { value: 'EUR', label: 'EUR (€)' },
    { value: 'MXN', label: 'MXN ($)' },
    { value: 'COP', label: 'COP ($)' },
    { value: 'CLP', label: 'CLP ($)' },
    { value: 'ARS', label: 'ARS ($)' },
    { value: 'BOB', label: 'BOB (Bs.)' },
    { value: 'DOP', label: 'DOP (RD$)' },
    { value: 'CRC', label: 'CRC (₡)' },
    { value: 'GTQ', label: 'GTQ (Q)' },
    { value: 'HNL', label: 'HNL (L)' },
    { value: 'NIO', label: 'NIO (C$)' },
    { value: 'PYG', label: 'PYG (₲)' },
    { value: 'UYU', label: 'UYU ($)' },
]

export function AccountForm({ initialData, onSubmit, onCancel, onDelete }: AccountFormProps) {
    const { mode } = useWorld()
    const { currency } = useCurrency()
    const [loading, setLoading] = useState(false)
    const [name, setName] = useState(initialData?.name || '')
    const [type, setType] = useState<Account['type']>(initialData?.type || 'debit')
    const [balance, setBalance] = useState(initialData?.balance?.toString() || '')
    const [initialBalance, setInitialBalance] = useState(initialData?.initial_balance?.toString() || '')
    const [creditLimit, setCreditLimit] = useState(initialData?.credit_limit?.toString() || '')
    const [cutoffDay, setCutoffDay] = useState(initialData?.cutoff_day?.toString() || '')
    const [paymentDay, setPaymentDay] = useState(initialData?.payment_day?.toString() || '')
    const [color, setColor] = useState(initialData?.color || COLORS[1])
    const [accountCurrency, setAccountCurrency] = useState<CurrencyCode>((initialData?.currency as CurrencyCode) || currency)
    const [world, setWorld] = useState<'personal' | 'joint'>(initialData?.world || 'personal')
    const [isShared, setIsShared] = useState(initialData?.is_shared || false)
    const [isColorsOpen, setIsColorsOpen] = useState(false)

    const quickColors = useMemo(() => {
        const selected = new Set<string>()
        const out: string[] = []
        const push = (c: string) => {
            if (selected.has(c)) return
            selected.add(c)
            out.push(c)
        }
        push(color)
        for (const c of COLORS) {
            if (out.length >= 8) break
            push(c)
        }
        return out
    }, [color])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            setLoading(true)
            await onSubmit({
                name,
                type,
                initial_balance: type === 'credit' ? 0 : (initialBalance ? parseFloat(initialBalance) : 0),
                balance: balance ? parseFloat(balance) : 0,
                credit_limit: type === 'credit' && creditLimit ? parseFloat(creditLimit) : 0,
                cutoff_day: type === 'credit' && cutoffDay ? parseInt(cutoffDay) : null,
                payment_day: type === 'credit' && paymentDay ? parseInt(paymentDay) : null,
                color,
                currency: accountCurrency,
                is_active: true,
                is_shared: isShared,
                world: world
            })
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* World Indicator Badge */}
            {!initialData && (
                <div className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-xl border mb-2 transition-all",
                    world === 'joint' 
                        ? "bg-indigo-50/50 dark:bg-indigo-900/10 border-indigo-200/50 dark:border-indigo-800/30 text-indigo-700 dark:text-indigo-400"
                        : "bg-blue-50/50 dark:bg-blue-900/10 border-blue-200/50 dark:border-blue-800/30 text-blue-700 dark:text-blue-400"
                )}>
                    <div className={cn(
                        "w-2 h-2 rounded-full animate-pulse",
                        world === 'joint' ? "bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]" : "bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"
                    )} />
                    <span className="text-[10px] font-black uppercase tracking-widest">
                        NUEVA CUENTA {world === 'joint' ? 'COMPARTIDA (EN EQUIPO)' : 'PERSONAL'}
                    </span>
                </div>
            )}

            {/* World Selector: Personal vs COMPARTIDO */}
            {mode === 'joint' && !initialData && (
                <div className="space-y-2">
                    <label className="text-sm font-bold text-zinc-700 dark:text-zinc-300 ml-1 flex items-center gap-2">
                        <Users size={16} className="text-indigo-500" />
                        ¿De quién es esta cuenta/tarjeta?
                    </label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700">
                        <button
                            type="button"
                            onClick={() => {
                                setWorld('personal')
                                setIsShared(false)
                            }}
                            className={`h-10 rounded-xl text-xs font-black transition-all ${world === 'personal' ? 'bg-white dark:bg-slate-900 shadow-sm text-blue-600 dark:text-blue-400' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            Personal
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setWorld('joint')
                                setIsShared(true) // For shared account logic compatibility
                            }}
                            className={`h-10 rounded-xl text-xs font-black transition-all ${world === 'joint' ? 'bg-white dark:bg-slate-900 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            COMPARTIDO
                        </button>
                    </div>
                    <p className="text-[10px] text-zinc-400 ml-2 italic">
                        {world === 'personal' ? 'Solo tú verás el detalle profundo, pero sumará al patrimonio familiar.' : 'Cuenta de uso común para ambos miembros.'}
                    </p>
                </div>
            )}

            {/* Account Type Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ACCOUNT_TYPES.map(t => {
                    const isEditing = !!initialData
                    const isCreditCard = initialData?.type === 'credit'
                    const isTargetCredit = t.id === 'credit'

                    // Logic: 
                    // 1. If it's a credit card, you can't change it.
                    // 2. If it's NOT a credit card, you can't make it a credit card.
                    // 3. You can switch between debit, savings, and cash freely.
                    const isDisabled = isEditing && (
                        (isCreditCard && t.id !== 'credit') ||
                        (!isCreditCard && isTargetCredit)
                    )

                    return (
                        <div
                            key={t.id}
                            onClick={() => !isDisabled && setType(t.id as any)}
                            className={`cursor-pointer rounded-xl border p-4 transition-all duration-200 ${type === t.id
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-600'
                                : isDisabled
                                    ? 'opacity-40 grayscale cursor-not-allowed border-gray-100 dark:border-slate-800'
                                    : 'border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600'
                                }`}
                        >
                            <div className="flex items-center gap-3 mb-2">
                                <div className={`p-2 rounded-lg ${type === t.id ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-500'}`}>
                                    <t.icon size={20} />
                                </div>
                                <span className={`font-bold ${type === t.id ? 'text-blue-900 dark:text-blue-100' : 'text-gray-900 dark:text-white'}`}>
                                    {t.name}
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                                {t.description}
                            </p>
                        </div>
                    )
                })}
            </div>

            {/* Basic Info */}
            <div className="space-y-4">
                <div className="flex gap-3">
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Nombre de la Cuenta
                        </label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder={type === 'credit' ? 'Ej. Visa Signature BCP' : 'Ej. Ahorros Interbank'}
                            className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Moneda
                        </label>
                        <select
                            value={accountCurrency}
                            disabled={!!initialData} // Lock currency on edit
                            onChange={(e) => setAccountCurrency(e.target.value as CurrencyCode)}
                            className="w-32 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold text-center cursor-pointer transition-all"
                        >
                            {CURRENCY_OPTIONS.map(opt => (
                                <option key={opt.value} value={opt.value} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold py-1">
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                
                {/* Joint Shared Toggle */}
                {mode === 'joint' && !initialData && (
                    <div className="flex items-center justify-between p-4 rounded-xl bg-indigo-50/30 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-800/20">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-800/30 text-indigo-600 dark:text-indigo-400">
                                <Users size={20} />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-indigo-900 dark:text-indigo-100">
                                    Cuenta Mancomunada
                                </label>
                                <p className="text-[10px] text-indigo-600/70 dark:text-indigo-400/70 uppercase font-black tracking-wider">
                                    Visible para ambos en el equipo
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsShared(!isShared)}
                            className={cn(
                                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                                isShared ? "bg-indigo-600" : "bg-gray-200 dark:bg-slate-700"
                            )}
                        >
                            <span
                                className={cn(
                                    "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                                    isShared ? "translate-x-6" : "translate-x-1"
                                )}
                            />
                        </button>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Dynamic Fields based on Type */}
                    {type === 'credit' ? (
                        <>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Línea de Crédito
                                </label>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 font-bold">{getCurrencySymbol(accountCurrency)}</span>
                                    <input
                                        type="number"
                                        required
                                        min="0"
                                        step="0.01"
                                        value={creditLimit}
                                        onChange={e => setCreditLimit(e.target.value)}
                                        className="w-full pl-14 pr-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                                    />
                                </div>
                            </div>
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                        Deuda Actual
                                    </label>
                                    <div className="group relative cursor-pointer inline-flex items-center text-xs text-red-500 font-normal">
                                        <Info size={13} className="mr-1" />
                                        <span>Deuda base</span>
                                        <div className="absolute right-0 bottom-full mb-2 hidden group-hover:flex w-64 p-2.5 bg-slate-900 text-white text-[11px] rounded-xl shadow-xl z-50 border border-slate-700 leading-tight">
                                            Deuda pendiente actual con la tarjeta. Define tu punto de partida contable.
                                        </div>
                                    </div>
                                </div>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 font-bold">{getCurrencySymbol(accountCurrency)}</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={balance}
                                        onChange={e => setBalance(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full pl-14 pr-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-red-200/50 dark:border-red-900/30 focus:outline-none focus:ring-2 focus:ring-red-500 font-mono"
                                    />
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className={!initialData ? 'sm:col-span-2' : ''}>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                        Saldo Inicial (Base)
                                    </label>
                                    <div className="group relative cursor-pointer inline-flex items-center text-xs text-amber-600 dark:text-amber-400 font-normal">
                                        <Info size={13} className="mr-1" />
                                        <span>Punto de partida</span>
                                        <div className="absolute right-0 bottom-full mb-2 hidden group-hover:flex w-64 p-2.5 bg-slate-900 text-white text-[11px] rounded-xl shadow-xl z-50 border border-slate-700 leading-tight">
                                            Es tu saldo de apertura. No genera un movimiento ni se cuenta como ingreso del mes; solo define con cuánto dinero inicias en esta cuenta.
                                        </div>
                                    </div>
                                </div>
                                <div className="relative">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 font-bold">{getCurrencySymbol(accountCurrency)}</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={initialBalance}
                                        onChange={e => setInitialBalance(e.target.value)}
                                        placeholder="500.00"
                                        className="w-full pl-14 pr-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-amber-200/50 dark:border-amber-900/30 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono font-medium"
                                    />
                                </div>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">💡 Punto de partida contable (no genera movimiento en el historial).</p>
                            </div>

                            {initialData && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Saldo Actual (Calculado)
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 font-bold">{getCurrencySymbol(accountCurrency)}</span>
                                        <input
                                            type="number"
                                            disabled
                                            step="0.01"
                                            value={balance}
                                            readOnly
                                            className="w-full pl-14 pr-4 py-2 rounded-xl bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-slate-900 dark:text-slate-200 font-mono cursor-not-allowed font-medium"
                                        />
                                    </div>
                                    <p className="text-[10px] text-gray-400 mt-1">Solo lectura. Se actualiza con transacciones.</p>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {type === 'credit' && (
                    <div className="grid grid-cols-2 gap-4 pt-2">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                                Día de Cierre
                            </label>
                            <input
                                type="number"
                                min="1"
                                max="31"
                                placeholder="Ej. 15"
                                value={cutoffDay}
                                onChange={e => setCutoffDay(e.target.value)}
                                className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-[10px] text-gray-400 mt-1">Día que cierra la facturación</p>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
                                Día de Pago
                            </label>
                            <input
                                type="number"
                                min="1"
                                max="31"
                                placeholder="Ej. 5"
                                value={paymentDay}
                                onChange={e => setPaymentDay(e.target.value)}
                                className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-gray-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <p className="text-[10px] text-gray-400 mt-1">Día límite de pago</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Visual Customization */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Personalización (Color de Tarjeta)
                </label>
                <div className="flex flex-wrap gap-3">
                    {quickColors.map((c, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => setColor(c)}
                            className={`h-10 w-10 rounded-full cursor-pointer transition-transform hover:scale-110 flex items-center justify-center shadow-sm relative overflow-hidden ${color === c ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900' : ''
                                }`}
                            style={{ background: c }}
                        >
                            {color === c && <Check className="text-white drop-shadow-md" size={16} />}
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={() => setIsColorsOpen(true)}
                        className="h-10 w-10 rounded-full shadow-sm ring-1 ring-black/10 dark:ring-white/10 overflow-hidden hover:scale-110 transition-transform"
                        title="Más colores"
                        aria-label="Más colores"
                    >
                        <div className="h-full w-full grid grid-cols-2 grid-rows-2">
                            <div style={{ background: COLORS[1] }} />
                            <div style={{ background: COLORS[3] }} />
                            <div style={{ background: COLORS[5] }} />
                            <div style={{ background: COLORS[6] }} />
                        </div>
                    </button>
                </div>
                <Modal isOpen={isColorsOpen} onClose={() => setIsColorsOpen(false)} title="Elige un color">
                    <div className="p-1">
                        <div className="grid grid-cols-6 sm:grid-cols-8 gap-3">
                            {COLORS.map((c, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => {
                                        setColor(c)
                                        setIsColorsOpen(false)
                                    }}
                                    className={`h-10 w-10 rounded-full cursor-pointer transition-transform hover:scale-110 flex items-center justify-center shadow-sm relative overflow-hidden ${color === c ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900' : ''
                                        }`}
                                    style={{ background: c }}
                                    title={c.startsWith('linear-gradient') ? 'Gold' : c}
                                >
                                    {color === c && <Check className="text-white drop-shadow-md" size={16} />}
                                </button>
                            ))}
                        </div>
                    </div>
                </Modal>
            </div>

            {/* Preview Card */}
            <div className="pt-4 border-t border-gray-100 dark:border-slate-800">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Vista Previa</p>
                <div className="transform scale-95 origin-left">
                    {/* We can't use CreditCard component directly here without importing it recursively or mocking props. 
                         Ideally we import it or just trust the color picker. 
                         For now, let's keep it simple. */}
                    <div
                        className="h-24 w-40 rounded-xl shadow-lg relative overflow-hidden flex flex-col p-3 text-white justify-between"
                        style={{ background: color }}
                    >
                        <div className="text-[10px] opacity-80">{type === 'credit' ? 'Crédito' : 'Débito'}</div>
                        <div className="font-bold text-sm truncate">{name || 'Nombre Cuenta'}</div>
                        <div className="text-xs text-right opacity-90">{getCurrencySymbol(accountCurrency)} ****</div>
                    </div>
                </div>
            </div>

            <div className="flex gap-3 justify-end pt-4">
                {initialData && onDelete && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onDelete}
                        disabled={loading}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 mr-auto"
                    >
                        <Trash2 size={18} className="mr-2" />
                        Eliminar
                    </Button>
                )}
                <Button type="button" variant="ghost" onClick={onCancel} disabled={loading}>
                    Cancelar
                </Button>
                <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white">
                    {loading ? 'Guardando...' : initialData ? 'Actualizar Cuenta' : 'Crear Cuenta'}
                </Button>
            </div>
        </form>
    )
}

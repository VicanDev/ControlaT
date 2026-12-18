import { useState, useEffect } from 'react'
import { WifiOff, ArrowRight, X, AlertCircle, Info, ChevronDown } from 'lucide-react'
import { Button } from '../ui/Button'
import { offlineQueue, type CachedAccount, type CachedCategory } from '../../lib/offlineQueue'
import type { CurrencyCode, TransactionType } from '../../types'
import { todayLocal } from '../../utils/dateParser'
import { getCategoryEmoji } from '../../utils/categoryIcon'

interface OfflineCaptureFormProps {
    /** Pre-selected type (from widget shortcut) */
    defaultType?: TransactionType
    onSaved: () => void
    onCancel: () => void
}

const CURRENCIES: CurrencyCode[] = ['PEN', 'USD', 'EUR', 'MXN', 'COP', 'CLP', 'ARS', 'BRL']

export function OfflineCaptureForm({ defaultType = 'expense', onSaved, onCancel }: OfflineCaptureFormProps) {
    const [type, setType] = useState<TransactionType>(defaultType)
    const [amount, setAmount] = useState('')
    const [description, setDescription] = useState('')
    const [currency, setCurrency] = useState<CurrencyCode>('PEN')
    const [date, setDate] = useState(todayLocal())
    const [accountId, setAccountId] = useState<string>('')
    const [categoryId, setCategoryId] = useState<string>('')
    const [docType, setDocType] = useState<'none' | 'boleta' | 'factura' | 'recibo'>('none')
    const [ruc, setRuc] = useState('')
    const [fiscalName, setFiscalName] = useState('')

    const [accounts, setAccounts] = useState<CachedAccount[]>([])
    const [categories, setCategories] = useState<CachedCategory[]>([])
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        offlineQueue.getCachedAccounts().then(accs => {
            setAccounts(accs)
            if (accs.length > 0) setAccountId(accs[0].id)
        })
        offlineQueue.getCachedCategories().then(cats => setCategories(cats))
    }, [])

    const filteredCategories = categories.filter(c => c.type === type)

    const handleSave = async () => {
        setError('')
        const amt = parseFloat(amount.replace(',', '.'))
        if (!amt || amt <= 0) { setError('Ingresa un monto válido.'); return }
        if (!description.trim()) { setError('Agrega una descripción.'); return }

        setSaving(true)
        try {
            await offlineQueue.enqueue({
                amount: amt,
                description: description.trim(),
                type,
                date,
                currency,
                account_id: accountId || null,
                category_id: categoryId || null,
                document_type: docType,
                ruc: ruc.trim() || undefined,
                fiscal_social_reason: fiscalName.trim() || undefined,
            })
            onSaved()
        } catch {
            setError('Error al guardar. Intenta de nuevo.')
        } finally {
            setSaving(false)
        }
    }

    const needsReview = !accountId || docType === 'boleta' || docType === 'factura'

    return (
        <div className="flex flex-col gap-4">

            {/* Offline banner */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-amber-700 dark:text-amber-400 text-xs font-semibold">
                <WifiOff size={13} />
                Modo sin conexión — se sincronizará al iniciar sesión
            </div>

            {/* Type toggle */}
            <div className="flex rounded-lg overflow-hidden border border-gray-200 dark:border-slate-700">
                {(['expense', 'income'] as TransactionType[]).map(t => (
                    <button
                        key={t}
                        type="button"
                        onClick={() => { setType(t); setCategoryId('') }}
                        className={`flex-1 py-2 text-sm font-black transition-colors ${type === t
                            ? t === 'expense'
                                ? 'bg-red-500 text-white'
                                : 'bg-emerald-500 text-white'
                            : 'bg-white dark:bg-slate-800 text-gray-500 dark:text-gray-400'
                            }`}
                    >
                        {t === 'expense' ? '💸 Gasto' : '💰 Ingreso'}
                    </button>
                ))}
            </div>

            {/* Amount + Currency */}
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <input
                        type="number"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={amount}
                        onChange={e => setAmount(e.target.value)}
                        className="w-full px-3 py-2.5 text-lg font-black rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div className="relative">
                    <select
                        value={currency}
                        onChange={e => setCurrency(e.target.value as CurrencyCode)}
                        className="h-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none pr-7"
                    >
                        {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
            </div>

            {/* Description */}
            <input
                type="text"
                placeholder="Descripción del movimiento"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />

            {/* Date */}
            <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />

            {/* Account (from cache) */}
            <div>
                <label className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 block">Cuenta</label>
                {accounts.length > 0 ? (
                    <div className="relative">
                        <select
                            value={accountId}
                            onChange={e => setAccountId(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none pr-7"
                        >
                            <option value="">Sin cuenta (revisar al sincronizar)</option>
                            {accounts.map(a => (
                                <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>
                            ))}
                        </select>
                        <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>
                ) : (
                    <p className="text-xs text-gray-400 italic px-1">
                        Sin cuentas en caché — se asignará al sincronizar.
                    </p>
                )}
            </div>

            {/* Category */}
            {filteredCategories.length > 0 && (
                <div>
                    <label className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 block">Categoría</label>
                    <div className="relative">
                        <select
                            value={categoryId}
                            onChange={e => setCategoryId(e.target.value)}
                            className="w-full px-3 py-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none pr-7"
                        >
                            <option value="">Sin categorizar</option>
                            {filteredCategories.map(c => (
                                <option key={c.id} value={c.id}>{getCategoryEmoji(c.icon)} {c.name}</option>
                            ))}
                        </select>
                        <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    </div>
                </div>
            )}

            {/* Document type */}
            <div>
                <label className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-1 block">Comprobante</label>
                <div className="flex gap-1.5 flex-wrap">
                    {(['none', 'boleta', 'factura', 'recibo'] as const).map(d => (
                        <button
                            key={d}
                            type="button"
                            onClick={() => setDocType(d)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${docType === d
                                ? 'bg-indigo-500 text-white border-indigo-500'
                                : 'bg-white dark:bg-slate-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-slate-700'
                                }`}
                        >
                            {d === 'none' ? 'Ninguno' : d.charAt(0).toUpperCase() + d.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            {/* Boleta / Factura extra fields */}
            {(docType === 'boleta' || docType === 'factura') && (
                <div className="space-y-2 p-3 rounded-lg bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-900/30">
                    <p className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                        Datos del comprobante (opcional)
                    </p>
                    <input
                        type="text"
                        placeholder="RUC / RFC / NIT / ID fiscal"
                        value={ruc}
                        onChange={e => setRuc(e.target.value)}
                        maxLength={20}
                        className="w-full px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                    <input
                        type="text"
                        placeholder="Razón Social / Nombre del emisor"
                        value={fiscalName}
                        onChange={e => setFiscalName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                </div>
            )}

            {/* Review indicator */}
            {needsReview && (
                <div className="flex items-start gap-2 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30 rounded-lg px-3 py-2">
                    <Info size={13} className="shrink-0 mt-0.5" />
                    <span>Este movimiento irá a <strong>revisión</strong> antes de sincronizarse (campos pendientes o es boleta/factura).</span>
                </div>
            )}

            {error && (
                <div className="flex items-center gap-2 text-xs text-red-500 bg-red-50 dark:bg-red-900/10 px-3 py-2 rounded-lg">
                    <AlertCircle size={12} />
                    {error}
                </div>
            )}

            <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={onCancel} type="button" className="flex-1">
                    <X size={14} className="mr-1" /> Cancelar
                </Button>
                <Button size="sm" onClick={handleSave} disabled={saving} type="button" className="flex-1">
                    {saving ? 'Guardando…' : <>Guardar offline <ArrowRight size={13} className="ml-1" /></>}
                </Button>
            </div>
        </div>
    )
}

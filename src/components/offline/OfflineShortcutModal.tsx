import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, CheckCircle2, Loader2, ArrowRight, WifiOff, FileText, Bot } from 'lucide-react'
import { offlineQueue } from '@/lib/offlineQueue'
import type { CachedAccount, CachedCategory } from '@/lib/offlineQueue'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { todayLocal } from '@/utils/dateParser'

export type ShortcutAction = 'add_expense' | 'add_income' | 'voice_expense' | 'smart_paste'

interface OfflineShortcutModalProps {
    isOpen: boolean
    onClose: () => void
    defaultType: ShortcutAction
}

export function OfflineShortcutModal({ isOpen, onClose, defaultType }: OfflineShortcutModalProps) {
    const isIncome = defaultType === 'add_income'
    const isAI = defaultType === 'voice_expense' || defaultType === 'smart_paste'
    const transactionType = isIncome ? 'income' : 'expense'

    // Form states
    const [amount, setAmount] = useState('')
    const [description, setDescription] = useState('')
    const [accountId, setAccountId] = useState('')

    // Document states
    const [documentType, setDocumentType] = useState<'none' | 'boleta' | 'factura' | 'recibo'>('none')
    const [documentNumber, setDocumentNumber] = useState('')
    const [ruc, setRuc] = useState('')

    // Cached data
    const [accounts, setAccounts] = useState<CachedAccount[]>([])
    const [categories, setCategories] = useState<CachedCategory[]>([])

    // UI states
    const [isSaving, setIsSaving] = useState(false)
    const [success, setSuccess] = useState(false)

    useEffect(() => {
        if (isOpen) {
            offlineQueue.getCachedAccounts().then(accs => {
                setAccounts(accs)
                if (accs.length === 1) setAccountId(accs[0].id)
            })
            offlineQueue.getCachedCategories().then(cats => setCategories(cats))

            // Reset state
            setAmount('')
            setDescription('')
            setAccountId('')
            setDocumentType('none')
            setDocumentNumber('')
            setRuc('')

            setSuccess(false)
            setIsSaving(false)
        }
    }, [isOpen])

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!amount || isNaN(Number(amount))) return

        setIsSaving(true)

        try {
            const defaultCat = categories.find(c => c.type === transactionType)

            await offlineQueue.enqueue({
                amount: transactionType === 'expense' ? Math.abs(Number(amount)) : Math.abs(Number(amount)),
                description: description || (transactionType === 'expense' ? 'Gasto rápido (Offline)' : 'Ingreso rápido (Offline)'),
                type: transactionType,
                date: todayLocal(),
                currency: 'PEN',
                account_id: accountId || null,
                category_id: defaultCat?.id || null,
                document_type: documentType,
                document_number: documentNumber || undefined,
                ruc: ruc || undefined
            })

            setSuccess(true)
            setTimeout(() => {
                onClose()
            }, 2000)

        } catch (error) {
            console.error('Error saving offline transaction:', error)
            alert('Error al guardar el movimiento. Intenta de nuevo.')
            setIsSaving(false)
        }
    }

    if (!isOpen) return null

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] grid place-items-center p-4 sm:p-0">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={success ? undefined : onClose}
                    className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                />

                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
                >
                    {/* Header */}
                    <div className={`shrink-0 px-6 py-4 flex items-center justify-between text-white ${isIncome ? 'bg-emerald-500' : 'bg-rose-500'}`}>
                        <h3 className="text-lg font-bold flex items-center gap-2">
                            {isIncome ? '� Nuevo Ingreso' : '� Nuevo Gasto'}
                            <span className="text-xs px-2 py-0.5 bg-white/20 rounded-full font-medium flex items-center gap-1">
                                <WifiOff size={12} /> Offline
                            </span>
                        </h3>
                        {!success && (
                            <button onClick={onClose} className="p-1 hover:bg-white/20 rounded-full transition-colors">
                                <X size={20} />
                            </button>
                        )}
                    </div>

                    {/* Content */}
                    <div className="p-6 overflow-y-auto">
                        {success ? (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="py-8 flex flex-col items-center text-center space-y-4"
                            >
                                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                                    <CheckCircle2 size={32} />
                                </div>
                                <div>
                                    <h4 className="text-xl font-bold text-slate-900 dark:text-white">¡Guardado Exitoso!</h4>
                                    <p className="text-slate-500 text-sm mt-1 px-4">Se sincronizará en la nube apenas recuperes conexión a internet.</p>
                                </div>
                            </motion.div>
                        ) : (
                            <form onSubmit={handleSave} className="space-y-5">

                                {isAI && (
                                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 rounded-xl flex items-start gap-3">
                                        <div className="text-amber-500 mt-0.5"><Bot size={20} /></div>
                                        <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">
                                            La IA requiere conexión a internet para procesar tu texto/audio. Por favor, <b>ingresa el gasto manualmente</b> por ahora.
                                        </p>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Monto a registrar</label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                            <span className="text-slate-500 font-medium">S/.</span>
                                        </div>
                                        <input
                                            type="number"
                                            inputMode="decimal"
                                            step="0.01"
                                            min="0"
                                            required
                                            autoFocus
                                            value={amount}
                                            onChange={(e) => setAmount(e.target.value)}
                                            className="block w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-3xl font-bold text-slate-900 dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:ring-2 focus:ring-blue-500 transition-shadow"
                                            placeholder="0.00"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Descripción breve</label>
                                    <Input
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="Ej. Almuerzo, Transporte..."
                                        className="h-12 bg-slate-50 dark:bg-slate-800"
                                    />
                                </div>

                                {accounts.length > 0 && (
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Cuenta</label>
                                        <select
                                            value={accountId}
                                            onChange={(e) => setAccountId(e.target.value)}
                                            className="w-full h-12 px-4 py-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                                        >
                                            <option value="">Pendiente (Decidir luego)</option>
                                            {accounts.map(acc => (
                                                <option key={acc.id} value={acc.id}>{acc.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Comprobante</label>
                                    <div className="grid grid-cols-4 gap-2">
                                        {['none', 'boleta', 'factura', 'recibo'].map(tipo => (
                                            <button
                                                key={tipo}
                                                type="button"
                                                onClick={() => setDocumentType(tipo as any)}
                                                className={`py-2 text-xs font-semibold rounded-lg capitalize border ${documentType === tipo
                                                    ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-900/40 dark:border-blue-700 dark:text-blue-300'
                                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                                                    }`}
                                            >
                                                {tipo === 'none' ? 'Ninguno' : tipo}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Extra fields for document type */}
                                {documentType !== 'none' && (
                                    <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl border border-slate-100 dark:border-slate-700 space-y-4 animate-in fade-in zoom-in-95 duration-200">
                                        <div className="flex items-center gap-2 mb-2 text-slate-500">
                                            <FileText size={16} />
                                            <span className="text-xs font-semibold uppercase tracking-wider">Datos Opcionales (Revisión Offline)</span>
                                        </div>

                                        {(documentType === 'factura' || documentType === 'recibo') && (
                                            <div>
                                                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">RUC / DNI (Opcional)</label>
                                                <Input
                                                    value={ruc}
                                                    onChange={(e) => setRuc(e.target.value)}
                                                    placeholder="10... / 20..."
                                                    className="h-10 text-sm"
                                                />
                                            </div>
                                        )}

                                        <div>
                                            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nº Comprobante (Opcional)</label>
                                            <Input
                                                value={documentNumber}
                                                onChange={(e) => setDocumentNumber(e.target.value)}
                                                placeholder="Ej. F001-00123"
                                                className="h-10 text-sm"
                                            />
                                        </div>

                                        <p className="text-[10px] sm:text-xs text-slate-500 text-center">
                                            Si dejas alguno vacío, la app marcará el gasto como "Pendiente" para que puedas subirle foto al llegar a casa.
                                        </p>
                                    </div>
                                )}

                                <div className="pt-2">
                                    <p className="text-xs text-slate-500 flex items-center justify-center gap-1.5 mb-3">
                                        <WifiOff size={14} /> Los datos se sincronizarán al recuperar conexión.
                                    </p>
                                    <Button
                                        type="submit"
                                        className={`w-full h-14 text-lg font-bold rounded-2xl ${isIncome ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'}`}
                                        disabled={!amount || isSaving}
                                    >
                                        {isSaving ? (
                                            <Loader2 className="animate-spin h-6 w-6" />
                                        ) : (
                                            <>Guardar Modo Offline <ArrowRight className="ml-2 h-5 w-5" /></>
                                        )}
                                    </Button>
                                </div>
                            </form>
                        )}
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    )
}

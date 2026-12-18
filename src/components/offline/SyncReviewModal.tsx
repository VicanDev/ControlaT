import { useState, useEffect } from 'react'
import { CheckCircle, Trash2, CloudUpload, AlertCircle, FileText, X, ChevronDown, Info } from 'lucide-react'
import { Button } from '../ui/Button'
import { offlineQueue, type OfflineTransaction, type CachedAccount, type CachedCategory } from '../../lib/offlineQueue'
import type { UseOfflineSyncReturn } from '../../hooks/useOfflineSync'
import type { CurrencyCode } from '../../types'

interface SyncReviewModalProps {
    queue: OfflineTransaction[]
    onClose: () => void
    sync: UseOfflineSyncReturn
}

const DOC_LABELS: Record<string, string> = {
    boleta: '🧾 Boleta',
    factura: '📄 Factura',
    recibo: '📋 Recibo',
    none: '',
}

const CURRENCIES: CurrencyCode[] = ['PEN', 'USD', 'EUR', 'MXN', 'COP', 'CLP', 'ARS', 'BRL']

export function SyncReviewModal({ queue, onClose, sync }: SyncReviewModalProps) {
    const [editingId, setEditingId] = useState<string | null>(null)
    const [editState, setEditState] = useState<Partial<OfflineTransaction>>({})
    const [syncing, setSyncing] = useState<Record<string, boolean>>({})
    const [discarding, setDiscarding] = useState<Record<string, boolean>>({})
    const [error, setError] = useState('')
    const [accounts, setAccounts] = useState<CachedAccount[]>([])
    const [categories, setCategories] = useState<CachedCategory[]>([])

    useEffect(() => {
        // Cargar cuentas y categorías cacheadas para que el usuario pueda asignar/editar en la revisión offline
        offlineQueue.getCachedAccounts().then(setAccounts).catch(() => setAccounts([]))
        offlineQueue.getCachedCategories().then(setCategories).catch(() => setCategories([]))
    }, [])

    const startEdit = (item: OfflineTransaction) => {
        setEditingId(item.offline_id)
        setEditState({ ...item })
        setError('')
    }

    const saveEdit = async () => {
        if (!editingId || !editState) return
        const updated = { ...queue.find(t => t.offline_id === editingId)!, ...editState }
        await offlineQueue.update(updated)
        setEditingId(null)
        await sync.refreshQueue()
    }

    const handleSync = async (item: OfflineTransaction) => {
        setError('')
        setSyncing(s => ({ ...s, [item.offline_id]: true }))
        try {
            await sync.syncReviewItem(item)
        } catch {
            setError(`Error al sincronizar "${item.description}". Verifica tu conexión.`)
        } finally {
            setSyncing(s => ({ ...s, [item.offline_id]: false }))
        }
    }

    const handleDiscard = async (offlineId: string) => {
        setDiscarding(s => ({ ...s, [offlineId]: true }))
        await sync.discardReviewItem(offlineId)
        setDiscarding(s => ({ ...s, [offlineId]: false }))
    }

    const handleDiscardAll = async () => {
        await sync.discardAll()
        onClose()
    }

    if (queue.length === 0) {
        return (
            <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
                    <CheckCircle size={40} className="text-emerald-500 mx-auto mb-3" />
                    <h3 className="font-black text-gray-900 dark:text-white text-lg">¡Todo sincronizado!</h3>
                    <p className="text-sm text-gray-500 mt-1">No hay movimientos pendientes de revisar.</p>
                    <Button className="mt-5 w-full" onClick={onClose}>Cerrar</Button>
                </div>
            </div>
        )
    }

    return (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-gray-100 dark:border-slate-800">
                    <div>
                        <h2 className="font-black text-gray-900 dark:text-white text-base flex items-center gap-2">
                            <CloudUpload size={18} className="text-amber-500" />
                            Movimientos por revisar
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {queue.length} movimiento{queue.length !== 1 ? 's' : ''} necesitan tu atención antes de sincronizarse.
                        </p>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                        <X size={20} />
                    </button>
                </div>

                {/* Info about why review is needed */}
                <div className="px-5 py-2.5 flex items-start gap-2 bg-amber-50 dark:bg-amber-900/10 text-xs text-amber-700 dark:text-amber-400">
                    <Info size={13} className="shrink-0 mt-0.5" />
                    <span>Estos movimientos tienen cuenta sin definir o son boleta/factura. Revisa, edita si es necesario, y sincroniza uno a uno o todos.</span>
                </div>

                {error && (
                    <div className="px-5 py-2 flex items-center gap-2 text-xs text-red-500 bg-red-50 dark:bg-red-900/10">
                        <AlertCircle size={12} /> {error}
                    </div>
                )}

                {/* List */}
                <div className="overflow-y-auto flex-1 divide-y divide-gray-100 dark:divide-slate-800">
                    {queue.map(item => (
                        <div key={item.offline_id} className="px-5 py-4">
                            {editingId === item.offline_id ? (
                                // ── Edit mode ──────────────────────────────────────────
                                <div className="space-y-2">
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            value={editState.amount ?? ''}
                                            onChange={e => setEditState(s => ({ ...s, amount: parseFloat(e.target.value) }))}
                                            className="w-28 px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        <div className="relative">
                                            <select
                                                value={editState.currency ?? 'PEN'}
                                                onChange={e => setEditState(s => ({ ...s, currency: e.target.value as CurrencyCode }))}
                                                className="px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                            <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                        </div>
                                    </div>
                                    <input
                                        type="text"
                                        value={editState.description ?? ''}
                                        onChange={e => setEditState(s => ({ ...s, description: e.target.value }))}
                                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="Descripción"
                                    />
                                    <input
                                        type="date"
                                        value={editState.date ?? ''}
                                        onChange={e => setEditState(s => ({ ...s, date: e.target.value }))}
                                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    {accounts.length > 0 && (
                                        <div className="space-y-1.5">
                                            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-300">
                                                Cuenta
                                            </label>
                                            <select
                                                value={editState.account_id ?? ''}
                                                onChange={e => setEditState(s => ({ ...s, account_id: e.target.value || null }))}
                                                className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                <option value="">Sin cuenta (decidir luego)</option>
                                                {accounts.map(acc => (
                                                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                    {categories.length > 0 && (
                                        <div className="space-y-1.5">
                                            <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-300">
                                                Categoría
                                            </label>
                                            <select
                                                value={editState.category_id ?? ''}
                                                onChange={e => setEditState(s => ({ ...s, category_id: e.target.value || null }))}
                                                className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                <option value="">Sin categoría (decidir luego)</option>
                                                {categories
                                                    .filter(cat => !editState.type || cat.type === editState.type)
                                                    .map(cat => (
                                                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                                                    ))}
                                            </select>
                                        </div>
                                    )}
                                    <div className="space-y-1.5">
                                        <label className="block text-[11px] font-medium text-gray-600 dark:text-gray-300">
                                            Comprobante
                                        </label>
                                        <div className="flex flex-wrap gap-1.5">
                                            {['none', 'boleta', 'factura', 'recibo'].map(tipo => (
                                                <button
                                                    key={tipo}
                                                    type="button"
                                                    onClick={() => setEditState(s => ({ ...s, document_type: tipo as any }))}
                                                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                                                        (editState.document_type ?? 'none') === tipo
                                                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-700 dark:text-indigo-200'
                                                            : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300'
                                                    }`}
                                                >
                                                    {tipo === 'none' ? 'Ninguno' : tipo}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    {editState.document_type && editState.document_type !== 'none' && (
                                        <div className="space-y-1.5">
                                            <input
                                                type="text"
                                                placeholder="Nº Comprobante (opcional)"
                                                value={editState.document_number ?? ''}
                                                onChange={e => setEditState(s => ({ ...s, document_number: e.target.value }))}
                                                className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    )}
                                    {(editState.document_type === 'boleta' || editState.document_type === 'factura') && (
                                        <div className="space-y-1.5 p-2 rounded-lg bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-800">
                                            <input
                                                type="text"
                                                placeholder="RUC / RFC / NIT / ID fiscal"
                                                value={editState.ruc ?? ''}
                                                onChange={e => setEditState(s => ({ ...s, ruc: e.target.value }))}
                                                className="w-full px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Razón Social"
                                                value={editState.fiscal_social_reason ?? ''}
                                                onChange={e => setEditState(s => ({ ...s, fiscal_social_reason: e.target.value }))}
                                                className="w-full px-2 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                            />
                                        </div>
                                    )}
                                    <div className="flex gap-2">
                                        <Button size="sm" onClick={saveEdit} className="flex-1 text-xs h-8">Guardar</Button>
                                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)} className="flex-1 text-xs h-8">Cancelar</Button>
                                    </div>
                                </div>
                            ) : (
                                // ── View mode ──────────────────────────────────────────
                                <div className="flex items-start gap-3">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className={`text-sm font-black ${item.type === 'expense' ? 'text-red-500' : 'text-emerald-600'}`}>
                                                {item.currency} {item.amount.toFixed(2)}
                                            </span>
                                            {item.document_type && item.document_type !== 'none' && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                                                    <FileText size={9} />
                                                    {DOC_LABELS[item.document_type]}
                                                </span>
                                            )}
                                            {!item.account_id && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400">
                                                    Sin cuenta
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-sm text-gray-700 dark:text-gray-300 truncate mt-0.5">{item.description}</p>
                                        <p className="text-[11px] text-gray-400 mt-0.5">
                                            {item.date} · Capturado {new Date(item.captured_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                        {item.ruc && (
                                            <p className="text-[10px] font-mono text-indigo-500 mt-0.5">ID: {item.ruc}</p>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-1.5 shrink-0">
                                        <button
                                            onClick={() => handleSync(item)}
                                            disabled={!!syncing[item.offline_id]}
                                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-50 transition-colors"
                                        >
                                            <CloudUpload size={11} />
                                            {syncing[item.offline_id] ? '…' : 'Subir'}
                                        </button>
                                        <button
                                            onClick={() => startEdit(item)}
                                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400 transition-colors"
                                        >
                                            Editar
                                        </button>
                                        <button
                                            onClick={() => handleDiscard(item.offline_id)}
                                            disabled={!!discarding[item.offline_id]}
                                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors"
                                        >
                                            <Trash2 size={11} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                {/* Footer */}
                <div className="px-5 py-4 border-t border-gray-100 dark:border-slate-800 flex gap-3">
                    <Button variant="outline" size="sm" onClick={handleDiscardAll} className="flex-1 text-red-500 hover:text-red-600 border-red-200 text-xs">
                        <Trash2 size={12} className="mr-1" /> Descartar todos
                    </Button>
                    <Button size="sm" onClick={onClose} className="flex-1 text-xs">
                        Cerrar
                    </Button>
                </div>
            </div>
        </div>
    )
}

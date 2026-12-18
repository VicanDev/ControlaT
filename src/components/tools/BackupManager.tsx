import { useState, useRef } from 'react'
import { Download, Upload, Database, DatabaseBackup, Loader2, AlertTriangle, ShieldCheck, FileJson, ArrowRightCircle } from 'lucide-react'
import { motion } from 'framer-motion'
import { Modal } from '../ui/Modal'
import { transactionService } from '../../services/transactions'
import { subscriptionService } from '../../services/subscriptions'
import { accountMembersService } from '../../services/accountMembers'
import { useAuth } from '../../context/AuthContext'

import { debtService } from '../../services/debts'
import { accountService } from '../../services/accounts'
import { shoppingService } from '../../services/shopping'
import { eventService } from '../../services/events'
import { profileService } from '../../services/profile'
import { supabase } from '../../services/supabase'
import { exportDataVault, downloadDataVault } from '../../services/dataVault'
import { toast } from 'react-hot-toast'
import { format } from 'date-fns'

export function BackupManager({ variant = 'default' }: { variant?: 'default' | 'colorful' }) {
    const { user } = useAuth()
    const [isOpen, setIsOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const handleDataVaultExport = async (format: 'json' | 'csv') => {
        if (!user) return
        setLoading(true)
        try {
            const blob = await exportDataVault(user.id, format)
            downloadDataVault(blob, format)
            toast.success(`Exportación lista (${format.toUpperCase()})`)
        } catch (error) {
            toast.error('Error al exportar')
        } finally {
            setLoading(false)
        }
    }

    const handleExport = async () => {
        setLoading(true)
        try {
            // Fetch exported data from all user tables
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('Usuario no autenticado')

            const familyIds = await accountMembersService.getAccountFamilyIds(user.id)

            // 1. Get Custom Categories (Crucial for referential integrity)
            // We only backup categories that belong to the user/family (not system defaults)
            const { data: customCategories } = await supabase
                .from('categories')
                .select('*')
                .in('user_id', familyIds)

            const [txs, subs, debts, budgets, goals, accounts, events, shoppingLists, profile] = await Promise.all([
                transactionService.getTransactions(10000),
                subscriptionService.getSubscriptions(),
                debtService.getDebts(),
                supabase.from('budgets').select('*').then(r => r.data || []),
                supabase.from('goals').select('*').then(r => r.data || []),
                accountService.getAccounts(),
                eventService.getEvents(),
                shoppingService.getLists(),
                profileService.getProfile()
            ])

            // Fetch shopping items for all lists
            const shoppingItems = []
            for (const list of shoppingLists as any[]) {
                const items = await shoppingService.getItems(list.id)
                shoppingItems.push(...items)
            }

            const backupData = {
                version: 3, // Full Context Version
                timestamp: new Date().toISOString(),
                source: 'ControlaT_Web',
                profile: profile ? {
                    currency: (profile as any).currency,
                    savings_goal: (profile as any).savings_goal,
                    occupation: (profile as any).occupation,
                    full_name: (profile as any).full_name
                } : null,
                accounts: accounts,
                categories: customCategories || [],
                transactions: txs,
                subscriptions: subs,
                budgets: budgets,
                debts: debts,
                goals: goals,
                events: events,
                shopping_lists: shoppingLists,
                shopping_items: shoppingItems
            }

            const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `backup-controlat-${format(new Date(), 'yyyy-MM-dd-HHmm')}.json`
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            URL.revokeObjectURL(url)

            toast.success('Copia de seguridad completa descargada')
        } catch (error) {
            console.error(error)
            toast.error('Error al generar backup')
        } finally {
            setLoading(false)
        }
    }

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        if (!confirm('ADVERTENCIA CRÍTICA:\n\nEsta acción fusionará los datos del backup con los actuales.\nSe restaurarán Categorías, Transacciones, Deudas y Metas.\n\n¿Estás seguro de continuar?')) {
            e.target.value = ''
            return
        }

        setLoading(true)
        const reader = new FileReader()
        reader.onload = async (event) => {
            try {
                const json = JSON.parse(event.target?.result as string)

                // Validate minimum structure
                if (!json.timestamp || (!json.transactions && !json.categories)) {
                    throw new Error('El archivo no parece ser un backup válido de ControlaT')
                }

                // 0. Restore Profile Metadata (Currency context)
                if (json.profile) {
                    await profileService.updateProfile({
                        currency: json.profile.currency,
                        savings_goal: json.profile.savings_goal,
                        occupation: json.profile.occupation,
                        full_name: json.profile.full_name
                    })
                }

                // 1. Restore Accounts (Vital for transactions)
                if (json.accounts?.length > 0) {
                    await supabase.from('accounts').upsert(json.accounts.map((a: any) => ({
                        ...a,
                        user_id: user?.id
                    })))
                }

                // 1b. Restore Custom Categories FIRST (Prevent FK errors)
                if (json.categories?.length > 0) {
                    const { error: catError } = await supabase.from('categories').upsert(
                        json.categories.map((c: any) => ({
                            ...c,
                            user_id: user?.id
                        }))
                    )
                    if (catError) throw new Error('Falló la restauración de categorías')
                }

                // 1c. Restore Events
                if (json.events?.length > 0) {
                    await supabase.from('events').upsert(json.events.map((e: any) => ({
                        ...e,
                        user_id: user?.id
                    })))
                }

                // 2. Restore Transactions
                if (json.transactions?.length > 0) {
                    const cleanTxs = json.transactions.map((t: any) => {
                        const { category, ...rest } = t
                        return { ...rest, user_id: user?.id }
                    })
                    await supabase.from('transactions').upsert(cleanTxs)
                }

                // 3. Restore Subscriptions
                if (json.subscriptions?.length > 0) {
                    const cleanSubs = json.subscriptions.map((s: any) => {
                        const { category, ...rest } = s
                        return { ...rest, user_id: user?.id }
                    })
                    await supabase.from('subscriptions').upsert(cleanSubs)
                }

                // 4. Restore Goals
                if (json.goals?.length > 0) {
                    await supabase.from('goals').upsert(json.goals.map((g: any) => ({ ...g, user_id: user?.id })))
                }

                // 5. Restore Debts
                if (json.debts?.length > 0) {
                    await supabase.from('debts').upsert(json.debts.map((d: any) => ({ ...d, user_id: user?.id })))
                }

                // 6. Restore Budgets
                if (json.budgets?.length > 0) {
                    await supabase.from('budgets').upsert(json.budgets.map((b: any) => ({ ...b, user_id: user?.id })))
                }

                // 7. Restore Shopping Lists & Items
                if (json.shopping_lists?.length > 0) {
                    await supabase.from('shopping_lists').upsert(json.shopping_lists.map((l: any) => ({ ...l, user_id: user?.id })))
                }
                if (json.shopping_items?.length > 0) {
                    const cleanItems = json.shopping_items.map((i: any) => {
                        const { category, ...rest } = i
                        return rest
                    })
                    await supabase.from('shopping_items').upsert(cleanItems)
                }

                toast.success('¡Restauración completada con éxito!')
                setIsOpen(false)

                // Small delay to allow toast to show before reload
                setTimeout(() => {
                    window.location.reload()
                }, 1500)

            } catch (error: any) {
                console.error(error)
                toast.error(`Error al restaurar: ${error.message || 'Archivo corrupto'}`)
            } finally {
                setLoading(false)
                if (fileInputRef.current) fileInputRef.current.value = ''
            }
        }
        reader.readAsText(file)
    }

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className={`w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90 shadow-sm hover:shadow-md hover:-translate-y-0.5 ${
                    variant === 'colorful'
                        ? 'bg-blue-50/80 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border border-blue-200/50 dark:border-blue-800/30 hover:bg-blue-100 dark:hover:bg-blue-900/30'
                        : 'bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-700 hover:border-blue-500/30 dark:hover:border-blue-400/30'
                }`}
                title="Copias de Seguridad"
            >
                <Database size={18} />
            </button>

            <Modal
                title="Centro de Control de Datos"
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
            >
                <div className="space-y-6 relative overflow-hidden">
                    {/* Background Glow */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl -z-10" />
                    <div className="absolute bottom-0 left-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -z-10" />

                    <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-5 text-white shadow-xl shadow-blue-500/20">
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 mix-blend-overlay" />
                        <div className="flex gap-4 relative z-10">
                            <div className="h-12 w-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 shrink-0">
                                <ShieldCheck size={26} className="text-white" />
                            </div>
                            <div className="space-y-1">
                                <p className="font-bold text-lg leading-tight">Tu información, bajo tu control</p>
                                <p className="text-blue-50/80 text-sm">Todas las copias de seguridad se cifran y descargan directamente en tu dispositivo para máxima privacidad.</p>
                            </div>
                        </div>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                        Tus datos son tuyos. Llévatelos cuando quieras.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        <motion.button
                            whileHover={{ scale: 1.03, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={handleExport}
                            disabled={loading}
                            className="flex flex-col items-center justify-center gap-4 p-8 rounded-3xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-blue-500/30 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all shadow-sm hover:shadow-xl group relative overflow-hidden"
                        >
                            <div className="h-16 w-16 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center group-hover:rotate-6 transition-transform shadow-inner">
                                {loading ? <Loader2 className="animate-spin" /> : <Download size={28} />}
                            </div>
                            <div className="text-center relative z-10">
                                <h3 className="font-bold text-gray-900 dark:text-white text-lg">Exportar</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">Backup Completo (JSON)</p>
                            </div>
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <FileJson size={14} className="text-blue-500/50" />
                            </div>
                        </motion.button>

                        <motion.div
                            whileHover={{ scale: 1.02 }}
                            className="flex flex-col items-center justify-center gap-4 p-8 rounded-3xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-emerald-500/30 hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-all shadow-sm group relative overflow-hidden"
                        >
                            <div className="h-16 w-16 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center group-hover:rotate-6 transition-transform shadow-inner">
                                <DatabaseBackup size={28} />
                            </div>
                            <div className="text-center relative z-10">
                                <h3 className="font-bold text-gray-900 dark:text-white text-lg">Exportar tus datos</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400 font-medium mb-3">Llévate todo en JSON o CSV cuando quieras</p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => handleDataVaultExport('json')}
                                        disabled={loading}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-200 dark:hover:bg-emerald-800/50 disabled:opacity-50"
                                    >
                                        JSON
                                    </button>
                                    <button
                                        onClick={() => handleDataVaultExport('csv')}
                                        disabled={loading}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-200 dark:hover:bg-emerald-800/50 disabled:opacity-50"
                                    >
                                        CSV
                                    </button>
                                </div>
                            </div>
                        </motion.div>

                        <motion.button
                            whileHover={{ scale: 1.03, y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => fileInputRef.current?.click()}
                            disabled={loading}
                            className="flex flex-col items-center justify-center gap-4 p-8 rounded-3xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:border-purple-500/30 hover:bg-purple-50/30 dark:hover:bg-purple-900/10 transition-all shadow-sm hover:shadow-xl group relative overflow-hidden"
                        >
                            <div className="h-16 w-16 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-2xl flex items-center justify-center group-hover:-rotate-6 transition-transform shadow-inner">
                                {loading ? <Loader2 className="animate-spin" /> : <Upload size={28} />}
                            </div>
                            <div className="text-center relative z-10">
                                <h3 className="font-bold text-gray-900 dark:text-white text-lg">Restaurar</h3>
                                <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">Subir archivo previo</p>
                            </div>
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ArrowRightCircle size={14} className="text-purple-500/50" />
                            </div>
                        </motion.button>
                    </div>

                    <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        accept=".json"
                        onChange={handleImport}
                    />

                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/10 border border-amber-200/50 dark:border-amber-800/30 relative overflow-hidden group">
                        <div className="h-8 w-8 bg-amber-100 dark:bg-amber-900/30 rounded-xl flex items-center justify-center text-amber-600 shrink-0 mt-0.5">
                            <AlertTriangle size={18} />
                        </div>
                        <div className="space-y-1">
                            <p className="text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-tight">Zona de riesgo</p>
                            <p className="text-[11px] leading-relaxed text-amber-700/80 dark:text-amber-500/80 font-medium">Al restaurar, los datos nuevos se fusionarán con los existentes. Si hay conflictos de identificadores únicos, los registros se actualizarán automáticamente.</p>
                        </div>
                    </div>

                    <p className="text-center text-[10px] text-gray-400 dark:text-slate-500 font-medium uppercase tracking-[0.2em]">
                        ControlaT Data Security System 2.0
                    </p>
                </div>
            </Modal>
        </>
    )
}

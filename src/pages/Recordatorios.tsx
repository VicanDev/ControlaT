/**
 * CONTROLAT - Recordatorios personalizados
 * Alertas in-app por fecha (Free). Push = Premium (futuro).
 */

import { useState, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, Plus, Calendar, Trash2, Check, Edit2, RefreshCw, HelpCircle } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { InfoBadge } from '../components/ui/InfoBadge'
import { useReminders } from '../hooks/useReminders'
import toast from 'react-hot-toast'
import { reminderService, type Reminder } from '../services/reminders'
import { format, parseISO, isBefore, isToday, isTomorrow, addDays, addWeeks, addMonths } from 'date-fns'
import { es } from 'date-fns/locale'
import { todayLocal } from '../utils/dateParser'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '../context/WorldContext'
import { useProfile } from '../context/ProfileContext'
import { useAccountProfiles } from '../hooks/useJointAccount'
import { User } from 'lucide-react'
import { cn } from '@/lib/utils'

type RecordatoriosVariant = 'default' | 'next'

export default function Recordatorios({ variant = 'default' }: { variant?: RecordatoriosVariant }) {
    const isNext = variant === 'next'
    const queryClient = useQueryClient()
    const { mode } = useWorld()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const isJointWorld = mode === 'joint'
    const familyUserIds = useMemo(() => profiles?.map(p => p.id) || [], [profiles])
    const worldFilter = isJointWorld ? 'joint' : undefined

    const { 
        reminders: allReminders, 
        isLoading, 
        isError, 
        create, 
        update, 
        delete: deleteReminder, 
        markCompleted, 
        isCreating, 
        isUpdating, 
        isDeleting 
    } = useReminders(worldFilter, isJointWorld ? familyUserIds : undefined)

    const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'partner'>('all')

    const reminders = useMemo(() => {
        if (!isJointWorld || ownerFilter === 'all') return allReminders
        if (ownerFilter === 'mine') return allReminders.filter(r => r.user_id === profile?.id)
        if (ownerFilter === 'partner') return allReminders.filter(r => r.user_id !== profile?.id)
        return allReminders
    }, [allReminders, isJointWorld, ownerFilter, profile?.id])

    // Carga diferida: alinear caché tras primer paint (Cuentas / Deudas / Pagos recurrentes)
    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['reminders'] })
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
    }, [queryClient])

    // Auto-Saneamiento: Devolver recordatorios personales a su origen al entrar en modo conjunto
    useEffect(() => {
        if (isJointWorld && profile?.id) {
            reminderService.resetMyRemindersToPersonal(profile.id)
                .then(() => queryClient.invalidateQueries({ queryKey: ['reminders'] }))
                .catch(err => console.error('Error in auto-healing reminders:', err))
        }
    }, [isJointWorld, profile?.id, queryClient])

    // iOS PWA: al volver a visible, refrescar lista (sin refetchOnWindowFocus en useReminders)
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['reminders'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient])
    const [modalOpen, setModalOpen] = useState(false)
    const [editing, setEditing] = useState<Reminder | null>(null)
    const [title, setTitle] = useState('')
    const [reminderDate, setReminderDate] = useState(todayLocal())
    const [notes, setNotes] = useState('')
    const [recurrence, setRecurrence] = useState<Reminder['recurrence_type']>('none')

    const pending = reminders.filter(r => !r.completed_at)
    const completed = reminders.filter(r => r.completed_at)

    const openCreate = () => {
        setEditing(null)
        setTitle('')
        setReminderDate(todayLocal())
        setNotes('')
        setRecurrence('none')
        setModalOpen(true)
    }

    const openEdit = (r: Reminder) => {
        setEditing(r)
        setTitle(r.title)
        setReminderDate(r.reminder_date)
        setNotes(r.notes || '')
        setRecurrence(r.recurrence_type || 'none')
        setModalOpen(true)
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!title.trim()) {
            toast.error('Escribe un título')
            return
        }
        try {
            if (editing) {
                await update({
                    id: editing.id,
                    input: {
                        title: title.trim(),
                        reminder_date: reminderDate,
                        notes: notes.trim() || null,
                        recurrence_type: recurrence,
                        world: 'personal',
                    }
                })
                toast.success('Recordatorio actualizado')
            } else {
                await create({
                    title: title.trim(),
                    reminder_date: reminderDate,
                    notes: notes.trim() || null,
                    recurrence_type: recurrence,
                    world: 'personal',
                })
                toast.success('Recordatorio creado')
            }
            setModalOpen(false)
        } catch {
            toast.error('Error al guardar')
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('¿Eliminar este recordatorio?')) return
        try {
            await deleteReminder(id)
            toast.success('Eliminado')
        } catch {
            toast.error('Error al eliminar')
        }
    }

    const handleMarkDone = async (reminder: Reminder) => {
        try {
            await markCompleted(reminder.id)

            if (reminder.recurrence_type && reminder.recurrence_type !== 'none') {
                const baseDate = parseISO(reminder.reminder_date)
                let nextDate: Date
                switch (reminder.recurrence_type) {
                    case 'daily':
                        nextDate = addDays(baseDate, 1)
                        break
                    case 'weekly':
                        nextDate = addWeeks(baseDate, 1)
                        break
                    case 'monthly':
                        nextDate = addMonths(baseDate, 1)
                        break
                    case 'quarterly':
                        nextDate = addMonths(baseDate, 3)
                        break
                    case 'semiannual':
                        nextDate = addMonths(baseDate, 6)
                        break
                    case 'annual':
                        nextDate = addMonths(baseDate, 12)
                        break
                    default:
                        nextDate = baseDate
                }

                const nextDateStr = format(nextDate, 'yyyy-MM-dd')
                await create({
                    title: reminder.title,
                    reminder_date: nextDateStr,
                    notes: reminder.notes,
                    recurrence_type: reminder.recurrence_type,
                    world: reminder.world,
                })
                toast.success('Marcado como hecho. Próximo recordatorio creado automáticamente.')
            } else {
                toast.success('Marcado como hecho')
            }
        } catch {
            toast.error('Error')
        }
    }

    const getDateLabel = (dateStr: string) => {
        const d = parseISO(dateStr)
        if (isToday(d)) return 'Hoy'
        if (isTomorrow(d)) return 'Mañana'
        return format(d, "d MMM yyyy", { locale: es })
    }

    const getDateStatus = (dateStr: string) => {
        const d = parseISO(dateStr)
        if (isBefore(d, new Date()) && !isToday(d)) return 'overdue'
        if (isToday(d)) return 'today'
        return 'upcoming'
    }

    const getRecurrenceLabel = (type: Reminder['recurrence_type']) => {
        switch (type) {
            case 'daily':
                return 'Diario'
            case 'weekly':
                return 'Semanal'
            case 'monthly':
                return 'Mensual'
            case 'quarterly':
                return 'Trimestral'
            case 'semiannual':
                return 'Semestral'
            case 'annual':
                return 'Anual'
            default:
                return ''
        }
    }

    const remindersInfoBadge = (
        <InfoBadge
            title={isJointWorld ? 'Recordatorios (COMPARTIDO)' : 'Recordatorios Financieros'}
            description={
                isJointWorld
                    ? 'Gestiona alertas y fechas críticas para el hogar o equipo (mundo COMPARTIDO).'
                    : 'No dejes que el "impuesto al olvido" afecte tu economía. Usa estas alertas para estar al día.'
            }
            bulletPoints={[
                "Escudo contra Multas: Avisos de SOAT, revisiones técnicas o impuestos municipales.",
                "Control de Intereses: Recordatorios clave para fechas de corte y límites de pago de tarjetas.",
                "Saneamiento Financiero: Tareas periódicas para revisar estados de cuenta o detectar cargos extra.",
                "Auto-Recurrencia: Al completar una tarea recurrente, el sistema agenda la próxima por ti."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-slate-950">
            <div className="max-w-2xl mx-auto px-4 py-6 pb-28" style={{ paddingLeft: 'max(1rem, env(safe-area-inset-left))', paddingRight: 'max(1rem, env(safe-area-inset-right))' }}>
                {isNext ? (
                    <>
                        <ScreenHeader
                            title="Recordatorios"
                            subtitle="Alertas por fecha; también en el centro de notificaciones."
                            showBack
                            actions={remindersInfoBadge}
                            icon={<Bell className={cn("w-6 h-6", isJointWorld ? "text-indigo-500" : "text-purple-500")} strokeWidth={2.25} />}
                        />
                        {isJointWorld && (
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 -mx-1 px-1 mt-2">
                                {[
                                    { 
                                        id: 'all', 
                                        label: 'TODOS', 
                                        icon: <Bell size={12} />,
                                        activeClass: "bg-gradient-to-r from-purple-600 to-blue-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/30 ring-2 ring-indigo-400/40 font-black",
                                        inactiveClass: "text-slate-400 dark:text-slate-400 border-gray-100 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-slate-800/50" 
                                    },
                                    { 
                                        id: 'mine', 
                                        label: profile?.full_name?.split(' ')[0] || 'Tú', 
                                        icon: <User size={12} />,
                                        activeClass: "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/40",
                                        inactiveClass: "text-blue-500 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 hover:bg-blue-50/50 dark:hover:bg-blue-900/20"
                                    },
                                    { 
                                        id: 'partner', 
                                        label: profiles?.find(p => p.id !== profile?.id)?.full_name?.split(' ')[0] || 'Pareja', 
                                        icon: <User size={12} />,
                                        activeClass: "bg-purple-600 border-purple-600 text-white shadow-md shadow-purple-500/25 ring-2 ring-purple-400/40",
                                        inactiveClass: "text-purple-500 dark:text-purple-400 border-purple-100 dark:border-purple-900/30 hover:bg-purple-50/50 dark:hover:bg-purple-900/20"
                                    }
                                ].map((btn) => (
                                    <button
                                        key={btn.id}
                                        onClick={() => setOwnerFilter(btn.id as any)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border whitespace-nowrap",
                                            ownerFilter === btn.id
                                                ? btn.activeClass
                                                : `bg-white dark:bg-slate-900/50 ${btn.inactiveClass}`
                                        )}
                                    >
                                        {btn.icon}
                                        {btn.label}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="mb-6 flex justify-end">
                            <Button
                                onClick={openCreate}
                                className={cn(
                                    "gap-2 text-white min-h-[48px] w-full sm:w-auto touch-manipulation shadow-lg",
                                    isJointWorld 
                                        ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20" 
                                        : "bg-purple-600 hover:bg-purple-700 shadow-purple-500/20"
                                )}
                                style={{ touchAction: 'manipulation' }}
                            >
                                <Plus size={18} />
                                Nuevo
                            </Button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className={cn(
                                    "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0",
                                    isJointWorld ? "bg-indigo-100 dark:bg-indigo-900/30" : "bg-purple-100 dark:bg-purple-900/30"
                                )}>
                                    <Bell className={cn("w-6 h-6", isJointWorld ? "text-indigo-600" : "text-purple-600")} />
                                </div>
                                <div className="min-w-0 flex-1 flex items-center justify-between">
                                    <div>
                                        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Recordatorios</h1>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Alertas por fecha.</p>
                                    </div>
                                    <div className="sm:hidden">
                                        {remindersInfoBadge}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="hidden sm:block">
                                    {remindersInfoBadge}
                                </div>
                                <Button 
                                    onClick={openCreate} 
                                    className={cn(
                                        "gap-2 text-white min-h-[48px] shrink-0 w-full sm:w-auto touch-manipulation shadow-lg",
                                        isJointWorld 
                                            ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20" 
                                            : "bg-purple-600 hover:bg-purple-700 shadow-purple-500/20"
                                    )} 
                                    style={{ touchAction: 'manipulation' }}
                                >
                                    <Plus size={18} />
                                    Nuevo
                                </Button>
                            </div>
                        </div>

                        {isJointWorld && (
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-6 -mx-1 px-1">
                                {[
                                    { 
                                        id: 'all', 
                                        label: 'TODOS', 
                                        icon: <Bell size={12} />,
                                        activeClass: "bg-gradient-to-r from-purple-600 to-blue-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/30 ring-2 ring-indigo-400/40 font-black",
                                        inactiveClass: "text-slate-400 dark:text-slate-400 border-gray-100 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-slate-800/50" 
                                    },
                                    { 
                                        id: 'mine', 
                                        label: profile?.full_name?.split(' ')[0] || 'Tú', 
                                        icon: <User size={12} />,
                                        activeClass: "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/40",
                                        inactiveClass: "text-blue-500 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 hover:bg-blue-50/50 dark:hover:bg-blue-900/20"
                                    },
                                    { 
                                        id: 'partner', 
                                        label: profiles?.find(p => p.id !== profile?.id)?.full_name?.split(' ')[0] || 'Pareja', 
                                        icon: <User size={12} />,
                                        activeClass: "bg-purple-600 border-purple-600 text-white shadow-md shadow-purple-500/25 ring-2 ring-purple-400/40",
                                        inactiveClass: "text-purple-500 dark:text-purple-400 border-purple-100 dark:border-purple-900/30 hover:bg-purple-50/50 dark:hover:bg-purple-900/20"
                                    }
                                ].map((btn) => (
                                    <button
                                        key={btn.id}
                                        onClick={() => setOwnerFilter(btn.id as any)}
                                        className={cn(
                                            "flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border whitespace-nowrap",
                                            ownerFilter === btn.id
                                                ? btn.activeClass
                                                : `bg-white dark:bg-slate-900/50 ${btn.inactiveClass}`
                                        )}
                                    >
                                        {btn.icon}
                                        {btn.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </>
                )}

                {isError && (
                    <div className="mb-4 rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/60 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                        Ocurrió un problema al cargar tus recordatorios. Verifica tu conexión y vuelve a intentarlo.
                    </div>
                )}

                {isLoading ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-20 rounded-2xl bg-gray-200 dark:bg-slate-800 animate-pulse" />
                        ))}
                    </div>
                ) : pending.length === 0 && completed.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-slate-700 p-8 text-center">
                        <Calendar className="w-12 h-12 mx-auto text-gray-400 dark:text-slate-500 mb-3" />
                        <p className="text-gray-600 dark:text-gray-400 font-medium">Sin recordatorios</p>
                        <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">Crea uno para no olvidar pagos, trámites o fechas importantes.</p>
                        <Button onClick={openCreate} variant="outline" className="mt-4">
                            Crear recordatorio
                        </Button>
                    </div>
                ) : (
                    <>
                        {pending.length > 0 && (
                            <section className="mb-8">
                                <h2 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Próximos</h2>
                                <ul className="space-y-3">
                                    {pending.map(r => {
                                        const status = getDateStatus(r.reminder_date)
                                        return (
                                            <li
                                                key={r.id}
                                                className={cn(
                                                    "rounded-2xl border p-4 bg-white dark:bg-slate-900 transition-colors",
                                                    status === 'overdue' ? 'border-red-200 dark:border-red-900/50 bg-red-50/30 dark:bg-red-950/20' :
                                                    status === 'today' ? (isJointWorld ? 'border-indigo-200 dark:border-indigo-800/50' : 'border-purple-200 dark:border-purple-800/50') :
                                                    'border-gray-100 dark:border-slate-800'
                                                )}
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                                            <p className="font-semibold text-gray-900 dark:text-white">
                                                                {r.title}
                                                            </p>
                                                            {isJointWorld ? (
                                                                r.user_id === profile?.id ? (
                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                                        <User size={10} />
                                                                        {profile?.full_name?.split(' ')[0] || 'Tú'}
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                                                        <User size={10} />
                                                                        {profiles?.find(p => p.id === r.user_id)?.full_name?.split(' ')[0] || 'Pareja'}
                                                                    </span>
                                                                )
                                                            ) : null}
                                                            {r.recurrence_type && r.recurrence_type !== 'none' && (
                                                                <span className={cn(
                                                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold",
                                                                    isJointWorld ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300" : "bg-purple-50 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300"
                                                                )}>
                                                                    <RefreshCw size={10} />
                                                                    {getRecurrenceLabel(r.recurrence_type)}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                                            {getDateLabel(r.reminder_date)}
                                                            {r.notes && ` · ${r.notes}`}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-1 flex-shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMarkDone(r)}
                                                            disabled={isUpdating}
                                                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
                                                            style={{ touchAction: 'manipulation' }}
                                                            title="Marcar como hecho"
                                                            aria-label="Marcar como hecho"
                                                        >
                                                            <Check size={18} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEdit(r)}
                                                            disabled={isUpdating || isDeleting}
                                                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
                                                            style={{ touchAction: 'manipulation' }}
                                                            title="Editar"
                                                            aria-label="Editar"
                                                        >
                                                            <Edit2 size={16} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(r.id)}
                                                            disabled={isDeleting}
                                                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
                                                            style={{ touchAction: 'manipulation' }}
                                                            title="Eliminar"
                                                            aria-label="Eliminar"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </li>
                                        )
                                    })}
                                </ul>
                            </section>
                        )}

                        {completed.length > 0 && (
                            <section>
                                <h2 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Hechos</h2>
                                <ul className="space-y-2">
                                    {completed.map(r => (
                                        <li
                                            key={r.id}
                                            className="rounded-xl border border-gray-100 dark:border-slate-800 p-3 bg-gray-50 dark:bg-slate-900/50 flex items-center justify-between"
                                        >
                                            <span className="text-gray-500 dark:text-gray-400 line-through">{r.title}</span>
                                            <span className="text-xs text-gray-400">{r.reminder_date}</span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </>
                )}
            </div>

            <Modal
                title={editing ? 'Editar recordatorio' : 'Nuevo recordatorio'}
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                keyboardAware
            >
                <form onSubmit={handleSubmit} className="space-y-5" style={{ touchAction: 'manipulation' }}>
                    <div className="flex flex-col gap-5">
                        <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-slate-200 dark:border-slate-700 divide-y-2 divide-slate-200 dark:divide-slate-700 overflow-hidden">
                            <div className="p-3">
                                <Input
                                    label="Título"
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                    placeholder="Ej. Pagar tarjeta, Renovar SOAT, Declarar impuestos..."
                                    required
                                    maxLength={200}
                                    className="border-none bg-transparent px-2 focus-visible:ring-0 shadow-none text-base w-[98%]"
                                />
                            </div>
                            <div className="p-3">
                                <Input
                                    label={
                                        <span className="flex items-center gap-1.5">
                                            <Calendar className="w-4 h-4 text-gray-400" />
                                            Fecha
                                        </span>
                                    }
                                    type="date"
                                    value={reminderDate}
                                    onChange={e => setReminderDate(e.target.value)}
                                    required
                                    className="border-none bg-transparent px-2 focus-visible:ring-0 shadow-none text-base w-[93%]"
                                />
                            </div>
                            <div className="p-3">
                                <Input
                                    label="Notas (opcional)"
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    placeholder="Detalle extra"
                                    className="border-none bg-transparent px-2 focus-visible:ring-0 shadow-none text-base w-[98%]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Repetición</label>
                            <div className="flex flex-wrap gap-1.5">
                                {([
                                    { value: 'none', label: 'Una sola vez' },
                                    { value: 'daily', label: 'Diario' },
                                    { value: 'weekly', label: 'Semanal' },
                                    { value: 'monthly', label: 'Mensual' },
                                    { value: 'quarterly', label: 'Trimestral' },
                                    { value: 'semiannual', label: 'Semestral' },
                                    { value: 'annual', label: 'Anual' },
                                ] as const).map(opt => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setRecurrence(opt.value)}
                                        className={cn(
                                            "min-h-[38px] px-3 py-1.5 rounded-xl text-[12px] font-bold border transition-all touch-manipulation",
                                            recurrence === opt.value
                                                ? (isJointWorld ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200' : 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-200')
                                                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-600'
                                        )}

                                        style={{ touchAction: 'manipulation' }}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Spacer para evitar que el teclado tape los botones guardando */}
                        <div className="h-4 pwa:h-12" />
                    </div>
                    <div className="flex flex-col gap-3 pt-8 pb-4">
                        <Button type="submit" className={cn("min-h-[50px] w-full touch-manipulation shadow-lg", isJointWorld ? "bg-indigo-600" : "bg-purple-600")} disabled={isCreating || !title.trim()} style={{ touchAction: 'manipulation' }}>
                            {isCreating ? 'Guardando…' : (editing ? 'Actualizar Recordatorio' : 'Crear Recordatorio')}
                        </Button>
                        <button type="button" onClick={() => setModalOpen(false)} className="py-2 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors">
                            Cancelar y cerrar
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    )
}

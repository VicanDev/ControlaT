// =====================================================
// Calendar - Centro de control preventivo financiero
// useDebts, useSubscriptions, calendarEvents, roundToCent
// todayLocal, parseDateLocal, convertAmount
// =====================================================

import { useState, useMemo, useRef, useEffect } from 'react'
import {
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    eachDayOfInterval,
    format,
    isSameMonth,
    isSameDay,
    addMonths,
    subMonths,
} from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus, Tag, HelpCircle } from 'lucide-react'
import { InfoBadge } from '../components/ui/InfoBadge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { TransactionForm } from '../components/transactions/TransactionForm'
import { eventService } from '../services/events'
import type { Transaction } from '../types'
import type { Event } from '../types/events'
import {
    useCurrency,
    getCurrencySymbol,
    convertAmount,
    type CurrencyCode,
} from '../context/CurrencyContext'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useDebts } from '../hooks/useDebtsAndSubscriptions'
import { useSubscriptions } from '../hooks/useDebtsAndSubscriptions'
import { useTransactionsByDateRange } from '../hooks/useTransactions'
import {
    mapToCalendarEvents,
    getEventsForDay,
    type CalendarEvent,
} from '../utils/calendarEvents'
import { todayLocal } from '../utils/dateParser'
import { roundToCent } from '../utils/math'
import { SkeletonCalendar } from '../components/ui/Skeleton'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '@/context/WorldContext'
import { useAuth } from '../context/AuthContext'
import { openGoogleCalendarEvent } from '../utils/googleCalendar'
import toast from 'react-hot-toast'
import { useProfile } from '../context/ProfileContext'
import { useAccountProfiles } from '../hooks/useJointAccount'

type CalendarVariant = 'default' | 'next'

export default function Calendar({ variant = 'default' }: { variant?: CalendarVariant }) {
    const isNext = variant === 'next'
    const queryClient = useQueryClient()
    const { rates, currency: userCurrency } = useCurrency()
    const { mode } = useWorld()
    const isJointWorld = mode === 'joint'
    const { user } = useAuth()
    const { profile } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const [currentMonth, setCurrentMonth] = useState(new Date())
    const [selectedDate, setSelectedDate] = useState<Date | null>(null)
    const [showSubscriptions, setShowSubscriptions] = useState(true)
    const [showDebts, setShowDebts] = useState(true)
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false)
    const detailPanelRef = useRef<HTMLDivElement>(null)

    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(monthStart)
    const startDate = startOfWeek(monthStart, { locale: es })
    const endDate = endOfWeek(monthEnd, { locale: es })
    const days = eachDayOfInterval({ start: startDate, end: endDate })

    // Filtro de mundo para el calendario
    // En Mancomunado: solo mancomunado (strict)
    // En Personal: personales + mancomunados (hybrid)
    // Visión Total (Personal + Joint) de toda la familia en modo conjunto
    const { data: subscriptions = [], isLoading: subsLoading } = useSubscriptions(isJointWorld ? undefined : 'personal')
    const { data: debts = [], isLoading: debtsLoading } = useDebts(isJointWorld ? undefined : 'personal')

    const { data: transactions = [], isLoading: txLoading } = useTransactionsByDateRange(
        startDate,
        endDate,
        isJointWorld ? 'joint' : 'personal'
    )
    const { data: events = [] } = useQuery({
        queryKey: ['events'],
        queryFn: () => eventService.getEvents(),
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: false, // iOS PWA: evitar refetch al volver (mismo criterio que Transacciones)
        retry: 2,
    })

    // Carga diferida: alinear caché tras primer paint (Cuentas / Deudas)
    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['events'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'] })
            queryClient.invalidateQueries({ queryKey: ['debts'] })
            queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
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

    // iOS PWA: al volver a visible, refrescar fuentes del calendario (sin refetchOnWindowFocus)
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['events'] })
            queryClient.invalidateQueries({ queryKey: ['transactions'] })
            queryClient.invalidateQueries({ queryKey: ['debts'] })
            queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient])

    const calendarEvents = useMemo(() => {
        const subs = showSubscriptions ? subscriptions : []
        const deb = showDebts ? debts : []
        return mapToCalendarEvents(subs, deb, startDate, endDate, userCurrency, rates)
    }, [subscriptions, debts, showSubscriptions, showDebts, startDate, endDate, userCurrency, rates])

    const eventsByDay = useMemo(() => {
        const map = new Map<string, CalendarEvent[]>()
        for (const day of days) {
            const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
            map.set(key, getEventsForDay(calendarEvents, day))
        }
        return map
    }, [days, calendarEvents])

    const todayStr = todayLocal()
    const isLoading = subsLoading || debtsLoading || txLoading

    const visibleTransactions = useMemo(() => {
        // En mundo Mancomunado, ya vienen filtradas por el hook con 'joint'
        if (isJointWorld) return transactions

        // En mundo Personal, el hook solo trae las propias del usuario
        if (!user?.id) return []
        return transactions.filter(t => t.user_id === user.id)
    }, [isJointWorld, transactions, user?.id])

    const getDayData = (day: Date) => {
        const dayStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
        const evs = eventsByDay.get(dayStr) || []

        const dayTxs = visibleTransactions.filter((t: Transaction) => (t.date || '').slice(0, 10) === dayStr)
        const income = dayTxs
            .filter((t: Transaction) => t.type === 'income')
            .reduce((acc: number, t: Transaction) => {
                const c = (t.currency || 'PEN') as CurrencyCode
                return acc + convertAmount(Number(t.amount), c, userCurrency, rates)
            }, 0)
        const expense = dayTxs
            .filter((t: Transaction) => t.type === 'expense')
            .reduce((acc: number, t: Transaction) => {
                const c = (t.currency || 'PEN') as CurrencyCode
                return acc + convertAmount(Number(t.amount), c, userCurrency, rates)
            }, 0)

        return { events: evs, income: roundToCent(income), expense: roundToCent(expense) }
    }

    const selectedDayEvents = selectedDate ? getEventsForDay(calendarEvents, selectedDate) : []
    const selectedDayTxs = selectedDate
        ? visibleTransactions.filter((t: Transaction) => (t.date || '').slice(0, 10) === format(selectedDate, 'yyyy-MM-dd'))
        : []

    const isOverdue = (dateStr: string) => dateStr < todayStr
    const isToday = (dateStr: string) => dateStr === todayStr

    // Scroll al panel de detalle al seleccionar un día (para que se vea el contenido sin buscar abajo)
    useEffect(() => {
        if (selectedDate && detailPanelRef.current) {
            const el = detailPanelRef.current
            requestAnimationFrame(() => {
                // iOS PWA: scroll suave puede trabar el hilo; instant es más seguro
                el.scrollIntoView({ behavior: isIOS() ? 'auto' : 'smooth', block: 'start' })
            })
        }
    }, [selectedDate])

    const calendarInfoBadge = (
        <InfoBadge
            title="Calendario Financiero"
            description={
                isJointWorld
                    ? 'Vencimientos, recurrentes y deudas del hogar/equipo organizados en el tiempo (mundo Mancomunado).'
                    : 'Visualiza el tiempo como un factor clave en tu dinero. Anticípate a tus compromisos y organiza tu flujo de caja.'
            }
            bulletPoints={[
                'Vencimientos de Deudas: Identifica rápidamente qué días debes realizar o recibir pagos importantes.',
                'Pagos Recurrentes: Observa cuándo se cobrarán tus suscripciones para asegurar fondos suficientes.',
                'Historial Diario: Haz clic en cualquier día para ver el detalle exacto de lo que ocurrió o se proyecta.',
                'Registro Rápido: Planifica el futuro añadiendo transacciones directamente en fechas específicas.',
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    const handleSyncEventToGoogleCalendar = (e: CalendarEvent) => {
        openGoogleCalendarEvent({
            title: `[ControlaT] ${e.tipo === 'subscription' ? 'Pago Recurrente' : 'Vencimiento'}: ${e.descripcion}`,
            details: `Monto: ${getCurrencySymbol(e.currency)} ${e.monto.toFixed(2)}\nTipo: ${e.tipo === 'subscription' ? 'Pago Recurrente' : 'Deuda / Préstamo'}\nSincronizado desde ControlaT.`,
            startDate: e.fecha_vencimiento,
            isAllDay: true
        })
        toast.success(`Abriendo Google Calendar para ${e.descripcion} 📅`)
    }

    const monthAndToggles = (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex items-center justify-between sm:justify-start gap-2 bg-gray-100 dark:bg-slate-800 p-1 rounded-xl">
                <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="h-8 w-8">
                    <ChevronLeft size={18} />
                </Button>
                <span className="text-xs font-bold text-gray-900 dark:text-white capitalize px-2">
                    {format(currentMonth, 'MMMM yyyy', { locale: es })}
                </span>
                <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="h-8 w-8">
                    <ChevronRight size={18} />
                </Button>
            </div>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => setShowSubscriptions(!showSubscriptions)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${showSubscriptions ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800' : 'bg-transparent text-gray-500 border-gray-200 dark:border-slate-700'}`}
                >
                    {showSubscriptions ? 'Recurrentes ON' : 'Recurrentes OFF'}
                </button>
                <button
                    type="button"
                    onClick={() => setShowDebts(!showDebts)}
                    className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${showDebts ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800' : 'bg-transparent text-gray-500 border-gray-200 dark:border-slate-700'}`}
                >
                    {showDebts ? 'Deudas ON' : 'Deudas OFF'}
                </button>
            </div>
        </div>
    )

    if (isLoading) return <SkeletonCalendar />

    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6">
            {isNext ? (
                <>
                    <ScreenHeader
                        title="Calendario financiero"
                        subtitle="Vencimientos, recurrentes y deudas en el tiempo."
                        showBack
                        icon={<CalendarIcon size={22} strokeWidth={2.25} className={isJointWorld ? "text-indigo-500" : "text-purple-500"} />}
                        actions={calendarInfoBadge}
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-4">{monthAndToggles}</div>
                </>
            ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-2 tracking-tight">
                            <CalendarIcon className={isJointWorld ? "text-indigo-600" : "text-purple-600"} size={24} />
                            Calendario Financiero
                            {calendarInfoBadge}
                        </h1>
                    </div>
                    {monthAndToggles}
                </div>
            )}

            <div className="bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl rounded-3xl border border-gray-100 dark:border-white/5 shadow-xl overflow-hidden">
                <div className="grid grid-cols-7 border-b border-gray-100 dark:border-white/5">
                    {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => (
                        <div key={day} className="py-4 text-center text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                            {day}
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-7 auto-rows-fr bg-gray-100/50 dark:bg-black/20 gap-px border-gray-100 dark:border-white/5">
                    {days.map((day) => {
                        const { events: dayEvents, income, expense } = getDayData(day)
                        const isCurrentMonth = isSameMonth(day, monthStart)
                        const isTodayDate = isSameDay(day, new Date())
                        const isSelected = selectedDate && isSameDay(day, selectedDate)

                        return (
                            <div
                                key={day.toString()}
                                onClick={() => setSelectedDate(day)}
                                className={`min-h-[80px] md:min-h-[100px] bg-white dark:bg-slate-900/80 p-1 flex flex-col items-center gap-1 cursor-pointer transition-all hover:bg-gray-50 dark:hover:bg-slate-800 border-b border-r border-gray-100/50 dark:border-white/5 relative overflow-hidden group
                                    ${!isCurrentMonth ? 'opacity-30 grayscale bg-gray-50/30 dark:bg-black/40' : ''}
                                    ${isTodayDate ? 'bg-purple-50/20 dark:bg-purple-900/10 shadow-inner' : ''}
                                    ${isSelected ? 'ring-2 ring-purple-500 ring-inset bg-purple-50/40 dark:bg-purple-900/20' : ''}
                                `}
                            >
                                <span
                                    translate="no"
                                    className={`text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full transition-all z-10 notranslate
                                        ${isTodayDate ? (isJointWorld ? 'bg-indigo-600 text-white' : 'bg-purple-600 text-white') + ' shadow-md shadow-primary-500/20 scale-105' : ''}
                                        ${isSelected && !isTodayDate ? (isJointWorld ? 'bg-indigo-500 text-white' : 'bg-purple-500 text-white') + ' shadow-md' : ''}
                                        ${!isSelected && !isTodayDate ? 'text-gray-500 dark:text-gray-400 group-hover:bg-gray-100 dark:group-hover:bg-white/10' : ''}
                                    `}
                                >
                                    {format(day, 'd')}
                                </span>

                                <div className="flex flex-col items-center w-full gap-0.5 z-0">
                                    {(income > 0 || expense > 0) && (
                                        <div className="flex items-center gap-1 mt-1">
                                            {income > 0 && <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Ingresos" />}
                                            {expense > 0 && <div className="w-1.5 h-1.5 rounded-full bg-red-500" title="Gastos" />}
                                        </div>
                                    )}
                                    {dayEvents.length > 0 && (
                                        <div className="flex flex-wrap justify-center gap-0.5 mt-1">
                                            {dayEvents.slice(0, 3).map((e) => (
                                                <span
                                                    key={e.id}
                                                    className={`text-[10px] ${e.estado === 'paid' ? 'opacity-50' : ''}`}
                                                    title={e.descripcion}
                                                >
                                                    {e.tipo === 'debt' ? '🔔' : '🔄'}
                                                </span>
                                            ))}
                                            {dayEvents.length > 3 && <span className="text-[10px]">+{dayEvents.length - 3}</span>}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>

            {selectedDate && (
                <div ref={detailPanelRef} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 shadow-lg">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                        <CalendarIcon size={20} className="text-purple-500" />
                        {format(selectedDate, "d 'de' MMMM, yyyy", { locale: es })}
                        {isSameDay(selectedDate, new Date()) && (
                            <span className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded-full font-bold">Hoy</span>
                        )}
                    </h3>

                    <div className="space-y-4">
                        <Button
                            onClick={() => setIsTransactionModalOpen(true)}
                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-3"
                        >
                            <Plus className="mr-2" size={18} />
                            Nueva Transacción
                        </Button>

                        {selectedDayEvents.length === 0 && selectedDayTxs.length === 0 ? (
                            <p className="text-slate-500 dark:text-slate-400 text-center py-8">Sin movimientos este día.</p>
                        ) : (
                            <div className="space-y-4">
                                {selectedDayEvents.map((e) => {
                                    const isUrgent = e.estado === 'pending' && (isOverdue(e.fecha_vencimiento) || isToday(e.fecha_vencimiento))
                                    return (
                                        <div
                                            key={e.id}
                                            className={`flex flex-col gap-1 p-3 rounded-xl border ${
                                                e.tipo === 'subscription'
                                                    ? 'bg-purple-50 dark:bg-purple-900/10 border-purple-100 dark:border-purple-800/30'
                                                    : 'bg-orange-50 dark:bg-orange-900/10 border-orange-100 dark:border-orange-800/30'
                                            } ${e.estado === 'paid' ? 'opacity-60' : ''} ${isUrgent ? 'ring-2 ring-red-400' : ''}`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span>{e.tipo === 'debt' ? '🔔' : '🔄'}</span>
                                                    <span className={`font-medium truncate ${e.estado === 'paid' ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                                                        {e.descripcion}
                                                    </span>
                                                    {isUrgent && <span className="text-[10px] font-bold text-red-600 bg-red-100 dark:bg-red-900/30 px-1.5 py-0.5 rounded shrink-0">Urgente</span>}
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="font-bold text-slate-900 dark:text-white">
                                                        {getCurrencySymbol(e.currency)} {e.monto.toFixed(2)}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(ev) => {
                                                            ev.stopPropagation()
                                                            handleSyncEventToGoogleCalendar(e)
                                                        }}
                                                        className="p-1 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
                                                        title="Agendar en Google Calendar"
                                                    >
                                                        <CalendarIcon size={15} />
                                                    </button>
                                                </div>
                                            </div>
                                            {/* Etiqueta de Dueño (Identidad) */}
                                            {isJointWorld && (
                                                <div className="flex items-center gap-1.5 mt-0.5">
                                                    <span className="text-[9px] font-black uppercase tracking-widest bg-white/50 dark:bg-black/20 px-1.5 py-0.5 rounded text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                                        {e.source.user_id === user?.id ? 'Mío' : (profiles?.find(p => p.id === e.source.user_id)?.full_name?.split(' ')[0] || 'Pareja')}
                                                        {e.source.world === 'joint' && ' · COMPARTIDO'}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}

                                {selectedDayTxs.map((tx: Transaction) => {
                                    const event = events.find((e: Event) => e.id === tx.event_id)
                                    return (
                                        <div key={tx.id} className="flex flex-col gap-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-slate-900 dark:text-white">{tx.description}</span>
                                                    {event && (
                                                        <span className="flex items-center gap-1 text-[10px] bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded-md font-bold uppercase">
                                                            <Tag size={10} /> {event.name}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className={`font-bold ${tx.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                                    {tx.type === 'income' ? '+' : '-'}
                                                    {getCurrencySymbol((tx.currency as CurrencyCode) || 'PEN')}
                                                    {roundToCent(Number(tx.amount)).toFixed(2)}
                                                </span>
                                            </div>
                                            {/* Etiqueta de Dueño en Transacción */}
                                            {isJointWorld && (
                                                <span className="text-[9px] font-black uppercase tracking-widest bg-white/50 dark:bg-black/10 px-1.5 py-0.5 rounded text-indigo-500 dark:text-indigo-400 self-start border border-indigo-100 dark:border-indigo-900/30">
                                                    Realizado por: {tx.user_id === user?.id ? 'Ti' : (profiles?.find(p => p.id === tx.user_id)?.full_name?.split(' ')[0] || 'Pareja')}
                                                </span>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <Modal title="Nueva Transacción" isOpen={isTransactionModalOpen} closeOnBackdropClick={false} onClose={() => setIsTransactionModalOpen(false)} maxWidth="4xl">
                {selectedDate && (
                    <TransactionForm
                        initialData={{
                            id: '',
                            description: '',
                            amount: 0,
                            date: format(selectedDate, 'yyyy-MM-dd'),
                            type: 'expense',
                            category_id: null,
                            currency: 'PEN',
                            exchange_rate: 1,
                        }}
                        onSuccess={() => {
                            queryClient.invalidateQueries({ queryKey: ['transactions'] })
                            setIsTransactionModalOpen(false)
                        }}
                        onCancel={() => setIsTransactionModalOpen(false)}
                    />
                )}
            </Modal>
        </div>
    )
}

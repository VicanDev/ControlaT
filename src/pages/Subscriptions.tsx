import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, CalendarClock, Search, LayoutGrid, LayoutList, Download, FileText, HelpCircle, MoreHorizontal, User, Share2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { InfoBadge } from '../components/ui/InfoBadge'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { Input } from '../components/ui/Input'
import { SubscriptionCard } from '../components/subscriptions/SubscriptionCard'
import { SubscriptionListItem } from '../components/subscriptions/SubscriptionListItem'
import { SubscriptionForm } from '../components/subscriptions/SubscriptionForm'
import { QuickPayModal } from '../components/dashboard/QuickPayModal'
import { subscriptionService } from '../services/subscriptions'
import { supabase } from '../services/supabase'
import { useAuth } from '../context/AuthContext'
import type { Subscription } from '../types'
import toast from 'react-hot-toast'
import { useCurrency, convertAmount } from '../context/CurrencyContext'
import type { CurrencyCode } from '../context/CurrencyContext'
import { openGoogleCalendarEvent } from '../utils/googleCalendar'
import { PrivacyMask } from '../components/ui/PrivacyMask'
import { useProfile } from '../context/ProfileContext'
import { generateSubscriptionReport } from '../utils/subscriptionPdfGenerator'
import { todayLocal } from '../utils/dateParser'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { useWorld } from '@/context/WorldContext'
import { useSubscriptions } from '../hooks/useDebtsAndSubscriptions'
import { useAccountProfiles } from '../hooks/useJointAccount'

type SubscriptionsVariant = 'default' | 'next'

export default function Subscriptions({ variant = 'default' }: { variant?: SubscriptionsVariant }) {
    const isNext = variant === 'next'
    const { format: formatMoney, formatExplicit, currency, symbol, rates } = useCurrency()
    const { user } = useAuth()
    const { mode } = useWorld()
    const { profile, isPremium } = useProfile()
    const { data: profiles } = useAccountProfiles(profile?.id)
    const isJointWorld = mode === 'joint'
    const worldFilter = isJointWorld ? 'joint' : undefined
    const { data: subscriptions = [], isLoading, refetch } = useSubscriptions(worldFilter)

    const myName = profile?.full_name?.split(' ')[0] || 'Tú'
    const partnerProfile = profiles?.find(p => p.id !== profile?.id)
    const partnerName = partnerProfile?.full_name?.split(' ')[0] || 'Pareja'
    
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [ownerFilter, setOwnerFilter] = useState<'all' | 'mine' | 'partner' | 'joint'>('all')
    const [searchTerm, setSearchTerm] = useState('')
    const [editingSubscription, setEditingSubscription] = useState<Subscription | null>(null)
    const [payingSubscription, setPayingSubscription] = useState<Subscription | null>(null)
    
    // UI Controls
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('list')
    const [showSubsMobileMenu, setShowSubsMobileMenu] = useState(false)
    const [sortBy, setSortBy] = useState<'next_payment' | 'amount_desc' | 'amount_asc'>('next_payment')
    const queryClient = useQueryClient()
    const location = useLocation()

    useEffect(() => {
        if (location.state?.openCreateModal) {
            setEditingSubscription(null)
            setIsModalOpen(true)
            window.history.replaceState({}, document.title)
        }
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['subscriptions', user?.id, mode] })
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
    }, [queryClient, location.state?.openCreateModal, mode])


    // iOS PWA: al volver a visible
    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            void refetch()
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [refetch])

    // Migración silenciosa v2: Normalizar suscripciones previas a 'personal' para que muestren la etiqueta del creador (👤 Juan, 👤 Norma)
    useEffect(() => {
        if (!profile?.id || isLoading) return
        const MIGRATION_KEY = `controlat_subs_world_personal_v2_${profile.id}`
        if (localStorage.getItem(MIGRATION_KEY)) return

        void (async () => {
            try {
                await supabase
                    .from('subscriptions')
                    .update({ world: 'personal' })
                    .eq('user_id', profile.id)
                    .eq('world', 'joint')
                localStorage.setItem(MIGRATION_KEY, '1')
                void refetch()
            } catch (e) {
                console.error('[ControlaT] Error en migración silenciosa de suscripciones:', e)
            }
        })()
    }, [profile?.id, isLoading, refetch])

    const handleSave = async (data: any) => {
        if (!user) return

        if (editingSubscription && editingSubscription.user_id && editingSubscription.user_id !== user.id) {
            toast.error('Solo el titular puede editar este pago recurrente')
            return
        }

        try {
            if (editingSubscription) {
                await subscriptionService.updateSubscription(editingSubscription.id, data)
                toast.success('Pago actualizado ✅')
            } else {
                // Inyectar user_id explícitamente para evitar error de validación
                await subscriptionService.createSubscription({ ...data, user_id: user.id })
                toast.success('Pago recurrente creado 🎯')
            }
            setIsModalOpen(false)
            setEditingSubscription(null)
            queryClient.invalidateQueries({ queryKey: ['subscriptions', user?.id, mode] })
            void refetch()
        } catch (error: any) {
            console.error(error)

            // User-friendly error messages
            if (error.message?.includes('Validación fallida')) {
                toast.error(error.message) // Show Zod validation error
            } else if (error.message?.includes('Fecha inválida')) {
                toast.error('⚠️ Fecha inválida (ej: 30 de Febrero no existe)')
            } else if (error.code === '23505') {
                toast.error('Ya existe un pago recurrente para esta categoría')
            } else if (error.code === '23503') {
                toast.error('Categoría inválida, por favor selecciona otra')
            } else {
                toast.error('Error al guardar pago recurrente')
            }
        }
    }

    const handleToggle = async (id: string, active: boolean) => {
        const targetSub = subscriptions.find(s => s.id === id)
        if (targetSub && user?.id && targetSub.user_id && targetSub.user_id !== user.id) {
            toast.error('Solo el titular puede pausar o reactivar este pago recurrente')
            return
        }
        try {
            await subscriptionService.toggleActive(id, active)
            queryClient.invalidateQueries({ queryKey: ['subscriptions', user?.id, mode] })
            void refetch()
        } catch (error) {
            console.error(error)
            toast.error('Error al actualizar')
        }
    }

    const handleDelete = async (id: string) => {
        const targetSub = subscriptions.find(s => s.id === id)
        if (targetSub && user?.id && targetSub.user_id && targetSub.user_id !== user.id) {
            toast.error('Solo el titular puede eliminar este pago recurrente')
            return
        }
        try {
            await subscriptionService.deleteSubscription(id)
            queryClient.invalidateQueries({ queryKey: ['subscriptions', user?.id, mode] })
            void refetch()
            toast.success('Pago eliminado')
        } catch (error) {
            console.error(error)
            toast.error('Error al eliminar')
        }
    }

    const handleExportPDF = () => {
        try {
            generateSubscriptionReport(processedSubscriptions, symbol, currency, rates)
            toast.success('Reporte generado 📄')
        } catch (error) {
            console.error(error)
            toast.error('Error al generar PDF')
        }
    }

    const handleExportExcel = async () => {
        try {
            const ExcelJS = await import('exceljs')
            const workbook = new ExcelJS.Workbook()
            const worksheet = workbook.addWorksheet('Pagos Recurrentes')

            // Header styling
            worksheet.columns = [
                { header: 'Servicio', key: 'description', width: 25 },
                { header: 'Monto', key: 'amount', width: 12 },
                { header: 'Frecuencia', key: 'frequency', width: 12 },
                { header: 'Día de Cobro', key: 'billing_day', width: 15 },
                { header: 'Mes', key: 'billing_month', width: 12 },
                { header: 'Categoría', key: 'category', width: 20 },
                { header: 'Estado', key: 'active', width: 10 }
            ]

            // Style header row
            worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
            worksheet.getRow(1).fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF6B46C1' } // Purple
            }
            worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' }

            // Add data
            processedSubscriptions.forEach(sub => {
                const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
                worksheet.addRow({
                    description: sub.description,
                    amount: sub.amount,
                    frequency: sub.frequency === 'monthly' ? 'Mensual' : 'Anual',
                    billing_day: sub.billing_day,
                    billing_month: sub.billing_month ? monthNames[sub.billing_month - 1] : '-',
                    category: sub.category?.name || 'Sin categoría',
                    active: sub.active ? 'Activo' : 'Pausado'
                })
            })

            // Generate file
            const buffer = await workbook.xlsx.writeBuffer()
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = `Pagos_Recurrentes_${todayLocal().replace(/-/g, '_')}.xlsx`
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            URL.revokeObjectURL(url)

            toast.success('Exportado a Excel 📊')
        } catch (error) {
            console.error(error)
            toast.error('Error al exportar')
        }
    }

    const handleGoogleCalendarSync = (sub: Subscription) => {
        const nextDate = subscriptionService.getNextPaymentDate(sub)
        openGoogleCalendarEvent({
            title: `[ControlaT] Pago Recurrente: ${sub.description}`,
            details: `Monto: ${formatExplicit(Number(sub.amount), (sub.currency || 'PEN') as CurrencyCode)}\nFrecuencia: ${sub.frequency === 'yearly' ? 'Anual' : 'Mensual'}\nCategoría: ${sub.category?.name || 'General'}\nSincronizado desde ControlaT.`,
            startDate: nextDate,
            isAllDay: true
        })
        toast.success(`Abriendo Google Calendar para ${sub.description} 📅`)
    }

    // Filter & Sort Logic — próxima fecha con calendario real (subscriptionService.getNextPaymentDate)
    const filteredByOwner = subscriptions.filter(sub => {
        if (!isJointWorld || ownerFilter === 'all') return true
        if (ownerFilter === 'mine') return sub.user_id === profile?.id && sub.world !== 'joint'
        if (ownerFilter === 'partner') return sub.user_id !== profile?.id && sub.world !== 'joint'
        if (ownerFilter === 'joint') return sub.world === 'joint'
        return true
    })

    const processedSubscriptions = filteredByOwner
        .filter(sub =>
            sub.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
            sub.category?.name.toLowerCase().includes(searchTerm.toLowerCase())
        )
        .sort((a, b) => {
            if (sortBy === 'amount_desc') return b.amount - a.amount
            if (sortBy === 'amount_asc') return a.amount - b.amount
            if (sortBy === 'next_payment') {
                const nextA = subscriptionService.getNextPaymentDate(a).getTime()
                const nextB = subscriptionService.getNextPaymentDate(b).getTime()
                return nextA - nextB
            }
            return 0
        })

    // Totales en moneda del usuario; redondeo a 2 decimales (matemática financiera)
    const rawMonthly = filteredByOwner
        .filter(s => s.active)
        .reduce((acc, curr) => {
            const amount = Number(curr.amount)
            const subCurrency = (curr.currency || 'PEN') as CurrencyCode
            const converted = convertAmount(amount, subCurrency, currency, rates)
            if (curr.frequency === 'yearly') return acc + converted / 12
            return acc + converted
        }, 0)
    const totalMonthly = Math.round(rawMonthly * 100) / 100

    const rawYearly = filteredByOwner
        .filter(s => s.active)
        .reduce((acc, curr) => {
            const amount = Number(curr.amount)
            const subCurrency = (curr.currency || 'PEN') as CurrencyCode
            const converted = convertAmount(amount, subCurrency, currency, rates)
            if (curr.frequency === 'yearly') return acc + converted
            return acc + converted * 12
        }, 0)
    const totalYearly = Math.round(rawYearly * 100) / 100

    const subsInfoBadge = (
        <InfoBadge
            title={isJointWorld ? 'Pagos recurrentes (Conjunto)' : 'Pagos Recurrentes'}
            description={
                isJointWorld
                    ? 'Administra pagos recurrentes y facturas fijas del hogar/equipo (mundo Mancomunado).'
                    : 'Administra tus compromisos fijos y servicios recurrentes para evitar sorpresas a fin de mes.'
            }
            bulletPoints={[
                "Calendario de Cobros: Visualiza qué día del mes se realizará cada cargo.",
                "Frecuencias Flexibles: Registra pagos mensuales o anuales y obtén el promedio mensual real.",
                "Impacto Anual: Descubre cuánto dinero te cuestan tus pagos recurrentes al cabo de un año (El Choque).",
                "Control de Estados: Pausa pagos recurrentes que no uses para excluirlas de tus cálculos de gasto."
            ]}
            icon={HelpCircle}
            className="mt-1"
        />
    )

    return (
        <div className="mx-auto max-w-7xl space-y-3 p-3 pb-24 sm:space-y-5 sm:p-4 md:space-y-6 md:p-6">
            <Modal
                isOpen={showSubsMobileMenu}
                onClose={() => setShowSubsMobileMenu(false)}
                title="Más opciones"
            >
                <div className="space-y-3 pt-2">
                    <Button
                        variant="outline"
                        onClick={() => {
                            handleExportPDF()
                            setShowSubsMobileMenu(false)
                        }}
                        className="w-full justify-start gap-3 h-12 rounded-xl border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-300"
                    >
                        <FileText size={20} />
                        Reporte PDF
                    </Button>
                    <Button
                        variant="outline"
                        onClick={() => {
                            void handleExportExcel()
                            setShowSubsMobileMenu(false)
                        }}
                        className="w-full justify-start gap-3 h-12 rounded-xl border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                    >
                        <Download size={20} />
                        Excel
                    </Button>
                </div>
            </Modal>

            {isNext ? (
                <>
                    <ScreenHeader
                        className="mb-1 md:mb-2"
                        title="Pagos recurrentes"
                        subtitle={isJointWorld ? "Pagos recurrentes y compromisos conjuntos." : "Pagos recurrentes y compromisos fijos."}
                        showBack
                        icon={<CalendarClock size={22} strokeWidth={2.25} className={isJointWorld ? "text-indigo-500" : "text-purple-500"} />}
                        actions={subsInfoBadge}
                    />

                    {isJointWorld && (
                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 -mx-1 px-1">
                            {[
                                { 
                                    id: 'all', 
                                    label: 'TODOS', 
                                    icon: <CalendarClock size={12} />, 
                                    activeClass: "bg-gradient-to-r from-purple-600 to-blue-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/30 ring-2 ring-indigo-400/40 font-black",
                                    inactiveClass: "text-slate-400 dark:text-slate-400 border-gray-100 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-slate-800/50" 
                                },
                                { 
                                    id: 'mine', 
                                    label: profile?.full_name?.split(' ')[0] || 'Tú', 
                                    icon: <User size={12} />,
                                    activeClass: "bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/25",
                                    inactiveClass: "text-blue-500 dark:text-blue-400 border-blue-100 dark:border-blue-900/30 hover:bg-blue-50/50 dark:hover:bg-blue-900/20"
                                },
                                { 
                                    id: 'partner', 
                                    label: profiles?.find(p => p.id !== profile?.id)?.full_name?.split(' ')[0] || 'Pareja', 
                                    icon: <User size={12} />,
                                    activeClass: "bg-purple-600 border-purple-600 text-white shadow-md shadow-purple-500/25",
                                    inactiveClass: "text-purple-500 dark:text-purple-400 border-purple-100 dark:border-purple-900/30 hover:bg-purple-50/50 dark:hover:bg-purple-900/20"
                                },
                                { 
                                    id: 'joint', 
                                    label: 'COMPARTIDO', 
                                    icon: <Share2 size={12} />,
                                    activeClass: "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/25",
                                    inactiveClass: "text-indigo-500 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20"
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
                    {/* Misma jerarquía que Deudas: acciones en barra bajo el título (evita que el h1 quede bajo status bar / recortado en PWA) */}
                    <div className="flex items-center gap-2 rounded-2xl border border-gray-100 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl p-3 shadow-sm">
                        <Button
                            onClick={() => {
                                if (!isPremium) {
                                    window.dispatchEvent(new CustomEvent('open-premium-modal'))
                                    return
                                }
                                setEditingSubscription(null)
                                setIsModalOpen(true)
                            }}
                            className={cn(
                                "flex-1 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-lg transition-all active:scale-[0.98] sm:flex-none sm:py-2",
                                isJointWorld 
                                    ? "bg-indigo-600 shadow-indigo-500/20 hover:bg-indigo-700" 
                                    : "bg-purple-600 shadow-purple-500/20 hover:bg-purple-700"
                            )}
                        >
                            <Plus className="mr-1.5 h-4 w-4 inline" />
                            Nuevo
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowSubsMobileMenu(true)}
                            className="md:hidden bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 rounded-xl h-10 w-10 p-0"
                            aria-label="Más opciones"
                        >
                            <MoreHorizontal size={20} />
                        </Button>
                    </div>
                </>
            ) : (
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
                            <div className={cn(
                                "p-1.5 rounded-xl",
                                isJointWorld ? "bg-indigo-50 dark:bg-indigo-900/30" : "bg-purple-50 dark:bg-purple-900/30"
                            )}>
                                <CalendarClock className={cn(
                                    "h-6 w-6",
                                    isJointWorld ? "text-indigo-600 dark:text-indigo-400" : "text-purple-600 dark:text-purple-400"
                                )} />
                            </div>
                            Pagos Recurrentes
                            {subsInfoBadge}
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400 mt-0.5 text-sm">
                            Administra tus pagos recurrentes y compromisos fijos. 📅
                        </p>
                        
                        {isJointWorld && (
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 -mx-1 px-1 mt-3">
                                {[
                                    { 
                                        id: 'all', 
                                        label: 'TODOS', 
                                        icon: <CalendarClock size={12} />, 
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
                                    },
                                    { 
                                        id: 'joint', 
                                        label: 'COMPARTIDO', 
                                        icon: <Share2 size={12} />,
                                        activeClass: "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-2 ring-indigo-400/40",
                                        inactiveClass: "text-indigo-500 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/30 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/20"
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
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button onClick={() => {
                            if (!isPremium) {
                                window.dispatchEvent(new CustomEvent('open-premium-modal'))
                                return
                            }
                            setEditingSubscription(null)
                            setIsModalOpen(true)
                        }} 
                        className={cn(
                            "text-white shadow-lg px-4 h-10 rounded-xl font-bold transition-all active:scale-95 text-sm",
                            isJointWorld 
                                ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20" 
                                : "bg-purple-600 hover:bg-purple-700 shadow-purple-500/20"
                        )}>
                            <Plus className="mr-1.5 h-4 w-4" />
                            Nuevo
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setShowSubsMobileMenu(true)}
                            className="md:hidden bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 rounded-xl h-10 w-10 p-0"
                            aria-label="Más opciones"
                        >
                            <MoreHorizontal size={20} />
                        </Button>
                    </div>
                </div>
            )}

            {/* Resumen compacto en móvil (PWA/TWA): dos columnas + tipografía menor para dejar sitio a la lista */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4">
                <div className={cn(
                    "rounded-xl border p-2.5 transition-all duration-300 sm:rounded-2xl sm:p-4",
                    isJointWorld 
                        ? "border-indigo-100 bg-indigo-50/50 hover:shadow-indigo-500/5 dark:border-indigo-900/40 dark:bg-indigo-900/20" 
                        : "border-purple-100 bg-purple-50/50 hover:shadow-purple-500/5 dark:border-purple-900/40 dark:bg-purple-900/20"
                )}>
                    <div className={cn(
                        "mb-0.5 flex items-center gap-1 sm:mb-1 sm:gap-2",
                        isJointWorld ? "text-indigo-600/90 dark:text-indigo-400/90" : "text-purple-600/90 dark:text-purple-400/90"
                    )}>
                        <CalendarClock size={14} className="shrink-0" />
                        <span className="text-[9px] font-semibold uppercase leading-tight tracking-wide sm:text-[10px]">
                            <span className="md:hidden">Prom. mensual</span>
                            <span className="hidden md:inline">Promedio mensual</span>
                        </span>
                    </div>
                    <p className="text-base font-bold leading-tight tracking-tight text-gray-900 dark:text-white sm:text-xl md:text-2xl lg:text-3xl">
                        <PrivacyMask>{formatMoney(totalMonthly)}</PrivacyMask>
                    </p>
                    <p className={cn(
                        "mt-0.5 truncate text-[9px] font-medium sm:mt-1 sm:text-[10px]",
                        isJointWorld ? "text-indigo-600/80 dark:text-indigo-400/80" : "text-purple-600/80 dark:text-purple-400/80"
                    )}>
                        {subscriptions.filter(s => s.active).length} activos
                    </p>
                </div>

                <div className="rounded-xl border border-gray-100 bg-white/60 p-2.5 transition-all duration-300 hover:border-red-100 hover:shadow-md hover:shadow-red-500/5 dark:border-slate-800/80 dark:bg-slate-900/60 dark:hover:border-red-900/30 sm:rounded-2xl sm:p-4">
                    <div className="mb-0.5 flex items-center justify-between gap-1 sm:mb-1 sm:gap-2">
                        <span className="text-[9px] font-semibold uppercase leading-tight tracking-wide text-gray-500 dark:text-gray-400 sm:text-[10px]">
                            Impacto anual
                        </span>
                        <span className="hidden shrink-0 rounded border border-red-100 bg-red-50 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-red-600 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-400 sm:inline sm:text-[9px]">
                            Choque ⚡
                        </span>
                    </div>
                    <p className="text-base font-bold leading-tight tracking-tight text-gray-900 dark:text-white sm:text-xl md:text-2xl lg:text-3xl">
                        <PrivacyMask>{formatMoney(totalYearly)}</PrivacyMask>
                    </p>
                    <p className="mt-0.5 hidden text-[10px] font-medium text-gray-400 dark:text-gray-500 sm:mt-1 md:block">
                        Proyección anualizada
                    </p>
                </div>
            </div>

            {/* Filtros: un solo scroll (main); exportes en escritorio o menú ⋯ en móvil */}
            <div className="rounded-xl border border-gray-100 bg-white/60 p-2 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/60 sm:rounded-2xl sm:p-3">
                <span className="sr-only">Buscar, ordenar y elegir vista de lista o cuadrícula</span>
                <p className="mb-1.5 hidden text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 md:mb-2 md:block">
                    Lista y búsqueda
                </p>
                <div className="flex flex-col gap-2 md:gap-3">
                    <div className="relative w-full">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
                        <Input
                            placeholder="Buscar por nombre o categoría..."
                            className="h-9 w-full rounded-xl border-0 bg-gray-100/80 pl-9 text-sm focus:ring-2 focus:ring-purple-500/20 dark:bg-slate-800/80 md:h-10"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <div className="flex h-9 items-center rounded-xl bg-gray-100/80 p-0.5 dark:bg-slate-800/80 md:h-10 md:p-1">
                                <button
                                    type="button"
                                    onClick={() => setSortBy('next_payment')}
                                    className={cn(
                                        'flex h-8 items-center rounded-lg px-2.5 text-[11px] font-bold transition-colors whitespace-nowrap sm:px-3 sm:text-xs',
                                        sortBy === 'next_payment'
                                            ? 'bg-white text-purple-600 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-purple-400'
                                            : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300',
                                    )}
                                >
                                    Próximo cobro
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSortBy('amount_desc')}
                                    className={cn(
                                        'flex h-8 items-center rounded-lg px-2.5 text-[11px] font-bold transition-colors whitespace-nowrap sm:px-3 sm:text-xs',
                                        sortBy === 'amount_desc'
                                            ? 'bg-white text-purple-600 shadow-sm ring-1 ring-black/5 dark:bg-slate-700 dark:text-purple-400'
                                            : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300',
                                    )}
                                >
                                    Mayor monto
                                </button>
                            </div>
                            <div
                                className="flex h-9 items-center rounded-xl bg-gray-100/80 p-0.5 dark:bg-slate-800/80 md:h-10 md:p-1"
                                role="group"
                                aria-label="Vista de tarjetas o filas"
                            >
                                <button
                                    type="button"
                                    onClick={() => setViewMode('list')}
                                    className={cn(
                                        'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                                        viewMode === 'list'
                                            ? 'bg-white text-purple-600 shadow-sm dark:bg-slate-700 dark:text-purple-400'
                                            : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300',
                                    )}
                                    title="Vista en filas"
                                >
                                    <LayoutList size={16} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('grid')}
                                    className={cn(
                                        'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                                        viewMode === 'grid'
                                            ? 'bg-white text-purple-600 shadow-sm dark:bg-slate-700 dark:text-purple-400'
                                            : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300',
                                    )}
                                    title="Vista en cuadrícula"
                                >
                                    <LayoutGrid size={16} />
                                </button>
                            </div>

                            {/* Identity Filters (Joint Mode Only) */}
                            {isJointWorld && (
                                <div className="flex h-9 items-center rounded-xl bg-gray-100/80 p-0.5 dark:bg-slate-800/80 md:h-10 md:p-1 gap-1 overflow-x-auto no-scrollbar">
                                    <button
                                        type="button"
                                        onClick={() => setOwnerFilter('all')}
                                        className={cn(
                                            "h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                                            ownerFilter === 'all'
                                                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm ring-1 ring-black/5"
                                                : "text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
                                        )}
                                    >
                                        TODOS
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOwnerFilter('mine')}
                                        className={cn(
                                            "h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                                            ownerFilter === 'mine'
                                                ? "bg-blue-600 text-white shadow-sm"
                                                : "text-blue-500 dark:text-blue-400 hover:bg-blue-50/50"
                                        )}
                                    >
                                        {myName}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOwnerFilter('partner')}
                                        className={cn(
                                            "h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                                            ownerFilter === 'partner'
                                                ? "bg-purple-600 text-white shadow-sm"
                                                : "text-purple-600 dark:text-purple-400 hover:bg-purple-50/50"
                                        )}
                                    >
                                        {partnerName}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOwnerFilter('joint')}
                                        className={cn(
                                            "h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap",
                                            ownerFilter === 'joint'
                                                ? "bg-indigo-600 text-white shadow-sm"
                                                : "text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/50"
                                        )}
                                    >
                                        COMPARTIDO
                                    </button>
                                </div>
                            )}
                        </div>
                        <div className="hidden flex-wrap items-center gap-2 md:flex">
                            <Button
                                variant="outline"
                                onClick={handleExportPDF}
                                className="h-9 rounded-xl border-red-100 px-3 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900/30 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-900/10"
                            >
                                <FileText size={14} className="mr-1.5" />
                                PDF
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => void handleExportExcel()}
                                className="h-9 rounded-xl border-emerald-100 px-3 text-xs font-bold text-emerald-600 hover:bg-emerald-50 dark:border-emerald-900/30 dark:bg-slate-800 dark:text-emerald-400 dark:hover:bg-emerald-900/10"
                            >
                                <Download size={14} className="mr-1.5" />
                                Excel
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {isLoading ? (
                <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-2 border-purple-200 dark:border-purple-800 border-t-purple-600 dark:border-t-purple-400 mx-auto" />
                </div>
            ) : processedSubscriptions.length === 0 ? (
                <div className="text-center py-14 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800/30">
                    <div className={cn(
                        "mx-auto w-12 h-12 rounded-xl flex items-center justify-center mb-4",
                        isJointWorld ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400" : "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400"
                    )}>
                        <CalendarClock size={24} />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                        {searchTerm ? 'No se encontraron resultados' : 'Sin pagos recurrentes'}
                    </h3>
                    <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-sm mx-auto text-sm">
                        {searchTerm ? 'Intenta con otro término de búsqueda.' : 'Agrega Netflix, alquiler o internet para llevar el control.'}
                    </p>
                    {!searchTerm && (
                        <Button
                            onClick={() => setIsModalOpen(true)}
                            className={cn(
                                "rounded-xl font-bold text-white shadow-lg",
                                isJointWorld 
                                    ? "bg-indigo-600 shadow-indigo-500/20 hover:bg-indigo-700" 
                                    : "bg-purple-600 shadow-purple-500/20 hover:bg-purple-700"
                            )}
                        >
                            Agregar primero
                        </Button>
                    )}
                </div>
            ) : (
                <div className="space-y-1">
                    {viewMode === 'grid' ? (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {processedSubscriptions.map(sub => (
                                <SubscriptionCard
                                    key={sub.id}
                                    subscription={sub}
                                    isJointWorld={isJointWorld}
                                    profiles={profiles || []}
                                    onToggle={(active) => handleToggle(sub.id, active)}
                                    onDelete={() => handleDelete(sub.id)}
                                    onEdit={() => {
                                        if (!isPremium) {
                                            window.dispatchEvent(new CustomEvent('open-premium-modal'))
                                            return
                                        }
                                        setEditingSubscription(sub)
                                        setIsModalOpen(true)
                                    }}
                                    onCalendarSync={() => handleGoogleCalendarSync(sub)}
                                    onPay={() => setPayingSubscription(sub)}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-2 sm:space-y-3">
                            {processedSubscriptions.map(sub => (
                                <SubscriptionListItem
                                    key={sub.id}
                                    subscription={sub}
                                    isJointWorld={isJointWorld}
                                    profiles={profiles || []}
                                    onToggle={(active) => handleToggle(sub.id, active)}
                                    onDelete={() => handleDelete(sub.id)}
                                    onEdit={() => {
                                        if (!isPremium) {
                                            window.dispatchEvent(new CustomEvent('open-premium-modal'))
                                            return
                                        }
                                        setEditingSubscription(sub)
                                        setIsModalOpen(true)
                                    }}
                                    onCalendarSync={() => handleGoogleCalendarSync(sub)}
                                    onPay={() => setPayingSubscription(sub)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}

            <Modal
                title={editingSubscription ? "Editar Pago Recurrente" : "Nuevo Pago Recurrente"}
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false)
                    setEditingSubscription(null)
                }}
            >
                <SubscriptionForm
                    initialData={editingSubscription ? {
                        description: editingSubscription.description,
                        amount: Number(editingSubscription.amount),
                        category_id: editingSubscription.category_id,
                        billing_day: editingSubscription.billing_day,
                        frequency: editingSubscription.frequency,
                        currency: editingSubscription.currency,
                        world: editingSubscription.world
                    } : undefined}
                    onSubmit={handleSave}
                    onCancel={() => {
                        setIsModalOpen(false)
                        setEditingSubscription(null)
                    }}
                />
            </Modal>

            {/* Modal de Pago Rápido (Modo Copiloto) */}
            <QuickPayModal
                isOpen={!!payingSubscription}
                onClose={() => setPayingSubscription(null)}
                subscription={payingSubscription}
                onSuccess={() => {
                    queryClient.invalidateQueries({ queryKey: ['subscriptions'] })
                    queryClient.invalidateQueries({ queryKey: ['transactions'] })
                    queryClient.invalidateQueries({ queryKey: ['accounts'] })
                    void refetch()
                }}
            />
        </div>
    )
}

import { useEffect, useState, lazy, Suspense } from 'react'
import { supabase } from '@/services/supabase'
import {
    Loader2, User, Mail, Lock,
    Search, Activity, Crown, Trash2, Calendar, Menu, RefreshCw, Download, AlertTriangle, ExternalLink, ChevronLeft,
    Database, Check,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { format, addDays, differenceInDays } from 'date-fns'
import { es } from 'date-fns/locale'
import { adminService } from '@/services/admin'
import { toast } from 'react-hot-toast'

const BroadcastManager = lazy(() => import('@/components/admin/BroadcastManager').then(m => ({ default: m.BroadcastManager })))
const CategoryManager = lazy(() => import('@/components/admin/CategoryManager').then(m => ({ default: m.CategoryManager })))
const AdminAnalytics = lazy(() => import('@/components/admin/AdminAnalytics').then(m => ({ default: m.AdminAnalytics })))
const ConsentsAdmin = lazy(() => import('./ConsentsAdmin'))
const BehaviorAnalytics = lazy(() => import('@/components/admin/BehaviorAnalytics').then(m => ({ default: m.BehaviorAnalytics })))
const GrowthFunnelAnalytics = lazy(() => import('@/components/admin/GrowthFunnelAnalytics').then(m => ({ default: m.GrowthFunnelAnalytics })))
const BlogManager = lazy(() => import('@/components/admin/BlogManager').then(m => ({ default: m.BlogManager })))
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { MembershipManager, SubscriptionSourceBadge } from '@/components/admin/MembershipManager'
import { todayLocal } from '@/utils/dateParser'
import { useFoundersClub } from '@/hooks/useFoundersClub'
import { FOUNDERS_CLUB } from '@/config/foundersClub'
import { useIsPWA } from '@/hooks/useIsPWA'

// 🔥 Types defined directly from RPC response structure
interface AdminOverviewData {
    overview: {
        total_users: number
        active_24h: number
        premium_users: number
        free_users: number
    }
    users: Array<{
        id: string
        email: string
        full_name: string | null
        is_premium: boolean
        is_admin?: boolean
        joined_at: string
        last_seen: string | null // RPC "last_seen_true"
        plan_type: 'free' | 'monthly' | 'lifetime' | 'ETERNO' | 'Premium' | 'Prueba30' | 'Prueba14' | string
        subscription_tier?: 'basic' | 'pro' | 'controlatodo' | string
        subscription_source?: 'mercadopago' | 'lemon_squeezy' | 'admin_manual' | 'partner_shared' | 'trial' | 'free' | string | null
        subscription_end_date: string | null
        joint_role?: 'owner' | 'member'
        partner_email?: string | null
        partner_name?: string | null
        tx_count: number
        net_worth: number
        status: 'active' | 'passive' | 'churned'
        is_whale: boolean
    }>
    users_by_month: Array<{ date: string; count: number }>
    active_users_daily: Array<{ date: string; count: number }>
    top_categories: Array<{
        name: string;
        usage_count: number;
    }>
}

type UserStat = AdminOverviewData['users'][0]

interface SnapshotAuditRow {
    snapshot_date: string
    accounts_with_snapshot: number
    last_updated_at: string | null
}

interface AdminDashboardProps {
    variant?: 'default' | 'next'
}

export default function AdminDashboard({ variant = 'default' }: AdminDashboardProps) {
    const isNext = variant === 'next'
    const [data, setData] = useState<AdminOverviewData | null>(null)
    const [loading, setLoading] = useState(true)
    const [searchParams, setSearchParams] = useSearchParams()
    const activeTab = searchParams.get('tab') || 'radar'
    const setActiveTab = (tab: string) => {
        setSearchParams(prev => {
            const next = new URLSearchParams(prev)
            if (tab === 'radar') {
                next.delete('tab')
            } else {
                next.set('tab', tab)
            }
            return next
        }, { replace: true })
    }
    const [searchTerm, setSearchTerm] = useState('')
    const [sortField, setSortField] = useState<'joined_at' | 'last_seen'>('joined_at')
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive' | 'churned'>('all')
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)

    const [selectedUser, setSelectedUser] = useState<UserStat | null>(null) // For Subscription
    const [modalTier, setModalTier] = useState<'basic' | 'pro' | 'controlatodo'>('controlatodo')
    const [modalDuration, setModalDuration] = useState<'keep' | '1m' | '3m' | '6m' | '12m' | 'custom'>('keep')
    const [modalCustomDate, setModalCustomDate] = useState('')

    useEffect(() => {
        if (selectedUser) {
            const currentTier = (selectedUser as any).subscription_tier?.toLowerCase()
            const isExp = selectedUser.subscription_end_date ? new Date(selectedUser.subscription_end_date) <= new Date() : false

            if (!selectedUser.is_premium || isExp) {
                setModalTier('basic')
                setModalDuration('1m')
            } else if (currentTier === 'pro') {
                setModalTier('pro')
                setModalDuration('keep')
            } else {
                setModalTier('controlatodo')
                setModalDuration('keep')
            }
            setModalCustomDate(selectedUser.subscription_end_date ? selectedUser.subscription_end_date.split('T')[0] : '')
        }
    }, [selectedUser])

    const isPWA = useIsPWA()
    const [updating, setUpdating] = useState(false)
    const [selectedUserForEmail, setSelectedUserForEmail] = useState<UserStat | null>(null)
    const [selectedUserForPassword, setSelectedUserForPassword] = useState<UserStat | null>(null)
    const [emailInput, setEmailInput] = useState('')
    const [passwordInput, setPasswordInput] = useState('')
    const [exportingExcel, setExportingExcel] = useState(false)
    const [page, setPage] = useState(0)
    const [refreshing, setRefreshing] = useState(false)

    const PAGE_SIZE = 25
    const { proCount } = useFoundersClub({ enabled: true })

    const [snapshotAuditRows, setSnapshotAuditRows] = useState<SnapshotAuditRow[]>([])
    const [snapshotAuditLoading, setSnapshotAuditLoading] = useState(false)

    async function fetchSnapshotAudit() {
        setSnapshotAuditLoading(true)
        try {
            const { data, error } = await supabase.rpc('admin_snapshot_audit_summary')
            if (error) throw error
            const rows = Array.isArray(data) ? data : []
            setSnapshotAuditRows(rows as SnapshotAuditRow[])
        } catch (e) {
            console.error('admin_snapshot_audit_summary', e)
            toast.error('No se pudo cargar la auditoría de snapshots')
            setSnapshotAuditRows([])
        } finally {
            setSnapshotAuditLoading(false)
        }
    }

    useEffect(() => {
        fetchData()
    }, [])

    useEffect(() => {
        if (activeTab === 'maintenance') {
            void fetchSnapshotAudit()
        }
    }, [activeTab])

    useEffect(() => {
        setPage(0)
    }, [searchTerm, statusFilter])

    async function fetchData(silent = false) {
        try {
            if (!silent) setLoading(true)
            const result = await adminService.getAnalyticsOverview()
            setData(result as AdminOverviewData)
            if (silent) toast.success('Datos actualizados')
        } catch (error) {
            console.error('Error loading admin data:', error)
            toast.error('Error cargando el Centro de Comando')
        } finally {
            setLoading(false)
        }
    }

    // --- Action Handlers ---

    // 1. Password Reset (validación: mínimo 8 caracteres)
    const handleUpdatePassword = async (userId: string, newPassword: string) => {
        if (newPassword.length < 8) {
            toast.error('La contraseña debe tener al menos 8 caracteres')
            return
        }
        if (!confirm('¿Restablecer cifrado de seguridad?')) return
        const toastId = toast.loading('Parchando seguridad...')
        try {
            await adminService.updateUserPassword(userId, newPassword)
            toast.success('Clave de seguridad actualizada', { id: toastId })
            setSelectedUserForPassword(null)
            setPasswordInput('')
        } catch (error: any) {
            toast.error('Fallo en la actualización', { id: toastId })
        }
    }

    // 2. Email Update (validación básica de email)
    const handleUpdateEmail = async (userId: string, newEmail: string) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(newEmail)) {
            toast.error('Ingresa un email válido')
            return
        }
        const toastId = toast.loading('Reenrutando identidad...')
        try {
            await adminService.updateUserEmail(userId, newEmail)
            toast.success('Identidad reenrutada', { id: toastId })
            setSelectedUserForEmail(null)
            setEmailInput('')
            fetchData()
        } catch (error: any) {
            toast.error('Error en el protocolo de identidad', { id: toastId })
        }
    }

    // 3. Subscription Management (Básico | Pro | ControlaTodo)
    const handleApplySubscription = async () => {
        if (!selectedUser) return
        setUpdating(true)
        try {
            let finalTier = modalTier
            let finalIsPremium = true
            let finalPlanType = 'Premium'
            let finalEndDate: string | null = null

            if (modalTier === 'basic') {
                finalTier = 'basic'
                finalIsPremium = false
                finalPlanType = 'Free'
                finalEndDate = null
            } else {
                const hasFutureDate = selectedUser.subscription_end_date && new Date(selectedUser.subscription_end_date) > new Date()
                const baseDate = hasFutureDate ? new Date(selectedUser.subscription_end_date!) : new Date()

                let newDate: Date
                if (modalDuration === 'keep') {
                    newDate = hasFutureDate ? baseDate : addDays(new Date(), 30)
                } else if (modalDuration === '1m') {
                    newDate = addDays(baseDate, 30)
                } else if (modalDuration === '3m') {
                    newDate = addDays(baseDate, 90)
                } else if (modalDuration === '6m') {
                    newDate = addDays(baseDate, 180)
                } else if (modalDuration === '12m') {
                    newDate = addDays(baseDate, 365)
                } else if (modalDuration === 'custom' && modalCustomDate) {
                    newDate = new Date(`${modalCustomDate}T23:59:59`)
                } else {
                    newDate = addDays(baseDate, 30)
                }
                finalEndDate = newDate.toISOString()
            }

            const finalSource = finalTier === 'basic' ? 'free' : 'admin_manual'

            // 1. Guardar en BD
            await adminService.updateUserSubscription(
                selectedUser.id,
                finalTier,
                finalIsPremium,
                finalPlanType,
                finalEndDate,
                finalSource
            )

            // 2. Optimistic update: actualizar el estado local (incluyendo cascada a su pareja si es titular)
            if (data) {
                setData(prev => {
                    if (!prev) return prev
                    const isOwner = selectedUser.joint_role === 'owner'
                    const partnerEmail = selectedUser.partner_email

                    return {
                        ...prev,
                        users: prev.users.map(u => {
                            if (u.id === selectedUser.id) {
                                return {
                                    ...u,
                                    is_premium: finalIsPremium,
                                    plan_type: finalPlanType,
                                    subscription_tier: finalTier,
                                    subscription_end_date: finalEndDate,
                                    subscription_source: finalSource,
                                }
                            }
                            // Si el usuario editado es titular y este es su invitado de pareja:
                            if (isOwner && partnerEmail && u.email === partnerEmail) {
                                if (finalIsPremium && finalTier === 'controlatodo') {
                                    return {
                                        ...u,
                                        is_premium: true,
                                        plan_type: finalPlanType,
                                        subscription_tier: 'controlatodo',
                                        subscription_end_date: finalEndDate,
                                        subscription_source: 'partner_shared',
                                    }
                                } else {
                                    return {
                                        ...u,
                                        is_premium: false,
                                        plan_type: 'Free',
                                        subscription_tier: 'basic',
                                        subscription_end_date: null,
                                        subscription_source: 'free',
                                    }
                                }
                            }
                            return u
                        })
                    }
                })
            }

            const tierName = finalTier === 'controlatodo' ? 'ControlaTodo 💎' : finalTier === 'pro' ? 'Plan Pro ⚡' : 'Plan Básico ⚪'
            toast.success(`${tierName} aplicado con éxito`)

            // 3. Re-fetch en background para confirmar sincronización con servidor
            fetchData()
            setSelectedUser(null)
        } catch (error: any) {
            console.error('❌ Error al actualizar membresía:', error)
            toast.error(error?.message || 'Error al actualizar membresía')
        } finally {
            setUpdating(false)
        }
    }

    // 4. Delete User (doble confirmación + log)
    const handleDeleteUser = async (user: UserStat) => {
        if (!confirm(`¿EXPULSAR COMANDANTE?\n\nEsto purgará todos los datos de ${user.email}.`)) return
        const confirmEmail = prompt(`Confirma identidad escribiendo el email:\n${user.email}`)
        if (confirmEmail?.trim() !== user.email) return toast.error('Identidad no coincide')

        try {
            await adminService.deleteUser(user.id)
            await adminService.logAdminAction('delete_user', { target_user_id: user.id, target_email: user.email })
            toast.success('Comandante purgado del sistema')
            if (data) {
                setData({
                    ...data,
                    users: data.users.filter(u => u.id !== user.id)
                })
            }
        } catch (error: any) {
            console.error('Purge error details:', error)
            toast.error(`Error en la purga: ${error.message || 'Fallo desconocido'}`)
        }
    }

    // 5. Export Excel (con loading)
    const handleExportExcel = async () => {
        if (!data) return
        setExportingExcel(true)
        const toastId = toast.loading('Generando Excel...')
        try {
            const ExcelJS = (await import('exceljs')).default
            const workbook = new ExcelJS.Workbook()
            const worksheet = workbook.addWorksheet('Comandantes')
            worksheet.columns = [
                { header: 'ID', key: 'id', width: 38 },
                { header: 'Email', key: 'email', width: 32 },
                { header: 'Nombre', key: 'full_name', width: 32 },
                { header: 'Rango', key: 'rank', width: 15 },
                { header: 'Estado', key: 'status', width: 15 },
                { header: 'Ultima Vez', key: 'last_seen', width: 20 },
                { header: 'Actividad (TXs)', key: 'txs', width: 15 },
                { header: 'Patrimonio', key: 'net_worth', width: 15 },
                { header: 'Registro', key: 'joined_at', width: 20 }
            ]
            data.users.forEach(u => {
                worksheet.addRow({
                    id: u.id,
                    email: u.email,
                    full_name: u.full_name || '-',
                    rank: u.is_premium ? 'PREMIUM' : 'BASE',
                    status: u.status.toUpperCase(),
                    last_seen: u.last_seen ? format(new Date(u.last_seen), 'dd/MM/yyyy HH:mm') : 'NUNCA',
                    txs: u.tx_count,
                    net_worth: u.net_worth,
                    joined_at: format(new Date(u.joined_at), 'dd/MM/yyyy HH:mm')
                })
            })
            const buffer = await workbook.xlsx.writeBuffer()
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `Radar_ControlaT_${format(new Date(), 'ddMMyy_HHmm')}.xlsx`
            a.click()
            URL.revokeObjectURL(url)
            toast.success('Excel exportado', { id: toastId })
        } catch (err) {
            toast.error('Error al exportar', { id: toastId })
        } finally {
            setExportingExcel(false)
        }
    }

    // --- Loading State ---
    if (loading) {
        return (
            <div
                className={
                    isNext
                        ? 'w-full flex flex-col items-center justify-center py-24 bg-slate-50 dark:bg-black text-primary-500 gap-4'
                        : 'h-screen w-full flex flex-col items-center justify-center bg-slate-50 dark:bg-black text-primary-500 gap-4'
                }
            >
                <Loader2 className="h-12 w-12 animate-spin" />
                <p className="text-[10px] uppercase font-black tracking-[0.3em] animate-pulse">Cargando Centro de Comando...</p>
            </div>
        )
    }

    // --- Filtering ---
    // --- Filtering & Sorting ---
    const users = data?.users || []

    const filteredAndSortedUsers = users
        .filter(u => {
            const matchesSearch = u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
            const matchesStatus = statusFilter === 'all' || u.status === statusFilter
            return matchesSearch && matchesStatus
        })
        .sort((a, b) => {
            const valA = a[sortField] || ''
            const valB = b[sortField] || ''
            const comparison = valA > valB ? 1 : -1
            return sortOrder === 'asc' ? comparison : -comparison
        })

    const paginatedUsers = filteredAndSortedUsers.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
    const totalPages = Math.ceil(filteredAndSortedUsers.length / PAGE_SIZE)

    return (
        <div className={cn('flex w-full bg-slate-50 dark:bg-black selection:bg-primary-500/30', isNext ? 'min-h-0' : 'min-h-screen')}>
            {/* Backdrop for Mobile */}
            <AnimatePresence>
                {isSidebarOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsSidebarOpen(false)}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[45] lg:hidden"
                    />
                )}
            </AnimatePresence>

            {/* Sidebar */}
            <AdminSidebar
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
            />

            {/* Main Content Area */}
            <main className="flex-1 relative w-full overflow-x-hidden">
                {/* Mobile Header */}
                <header className="lg:hidden flex items-center justify-between p-4 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 sticky top-0 z-40">
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setIsSidebarOpen(true)}
                            className="text-gray-500"
                        >
                            <Menu size={24} />
                        </Button>
                        <span className="font-black text-xs uppercase tracking-widest text-gray-900 dark:text-white">Admin Radar</span>
                    </div>
                    <div className="h-8 w-8 rounded-full bg-primary-100 dark:bg-primary-900/20 text-primary-600 flex items-center justify-center text-[10px] font-black">
                        AD
                    </div>
                </header>

                {/* Header Backdrop */}
                <div className="absolute top-0 left-0 w-full h-64 bg-gradient-to-b from-slate-200 dark:from-slate-900 to-transparent opacity-50 pointer-events-none" />

                <div className="p-4 sm:p-8 pb-32 max-w-7xl mx-auto relative z-10 space-y-6 sm:space-y-10">
                    {isNext && (
                        <div className="flex flex-wrap items-center gap-3 -mt-2 mb-2">
                            <Link
                                to="/vista-general"
                                className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
                            >
                                <ChevronLeft size={18} strokeWidth={2.5} />
                                Volver a la app
                            </Link>
                        </div>
                    )}

                    {/* --- VIEW: RADAR (Overview) --- */}
                    {activeTab === 'radar' && (
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">

                            {/* Top Stats Row */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-2 sm:gap-4">
                                        <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-primary-100 dark:bg-primary-900/20 text-primary-600 flex items-center justify-center shrink-0">
                                            <User size={20} className="sm:size-6" />
                                        </div>
                                        <div>
                                            <p className="text-[8px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest">Usuarios</p>
                                            <h3 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tighter">{data?.overview.total_users}</h3>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-2 sm:gap-4">
                                        <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/20 text-emerald-600 flex items-center justify-center shrink-0">
                                            <Activity size={20} className="sm:size-6" />
                                        </div>
                                        <div>
                                            <p className="text-[8px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest">Activos 24h</p>
                                            <h3 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tighter">{data?.overview.active_24h}</h3>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-2 sm:gap-4">
                                        <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-indigo-100 dark:bg-indigo-900/20 text-indigo-600 flex items-center justify-center shrink-0">
                                            <Crown size={20} className="sm:size-6" />
                                        </div>
                                        <div>
                                            <p className="text-[8px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest">Premium</p>
                                            <h3 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tighter">{data?.overview.premium_users ?? 0}</h3>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-800">
                                    <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-2 sm:gap-4">
                                        <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-amber-100 dark:bg-amber-900/20 text-amber-600 flex items-center justify-center shrink-0">
                                            <Crown size={20} className="sm:size-6" />
                                        </div>
                                        <div>
                                            <p className="text-[8px] sm:text-[10px] font-black text-gray-400 uppercase tracking-widest">Founders</p>
                                            <h3 className="text-xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tighter">{proCount}/{FOUNDERS_CLUB.MAX_SLOTS}</h3>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* ⚠️ Alerta automática Founders Club */}
                            {proCount >= 80 && proCount < FOUNDERS_CLUB.MAX_SLOTS && (
                                <div className="flex items-start gap-4 p-5 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-400 dark:border-amber-600 shadow-lg shadow-amber-500/10">
                                    <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
                                        <AlertTriangle size={20} className="text-amber-600 dark:text-amber-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-black text-amber-900 dark:text-amber-300 text-sm uppercase tracking-wide">
                                            ⚡ Acción requerida — Quedan {FOUNDERS_CLUB.MAX_SLOTS - proCount} cupos Founders
                                        </p>
                                        <p className="text-amber-800/80 dark:text-amber-400/80 text-xs mt-1 leading-relaxed">
                                            Debes crear un plan de <strong>S/ 12.90/mes</strong> en MercadoPago y actualizar el link en{' '}
                                            <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded text-[10px]">src/config/foundersClub.ts → REGULAR_MONTHLY_LINK</code>{' '}
                                            antes de que se agoten los {FOUNDERS_CLUB.MAX_SLOTS} cupos.
                                        </p>
                                        {!isPWA && (
                                            <a
                                                href="https://www.mercadopago.com.pe/subscription-plans/list"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 mt-3 text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline"
                                            >
                                                <ExternalLink size={12} />
                                                Ir a MercadoPago → Planes de suscripción
                                            </a>
                                        )}
                                    </div>
                                </div>
                            )}

                            {proCount >= FOUNDERS_CLUB.MAX_SLOTS && (
                                <div className="flex items-start gap-4 p-5 rounded-2xl bg-red-50 dark:bg-red-900/20 border-2 border-red-400 dark:border-red-600 shadow-lg shadow-red-500/10">
                                    <div className="h-10 w-10 rounded-xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center shrink-0">
                                        <AlertTriangle size={20} className="text-red-600 dark:text-red-400" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-black text-red-900 dark:text-red-300 text-sm uppercase tracking-wide">
                                            🚨 Founders Club agotado — El link de S/ 12.90 aún no está configurado
                                        </p>
                                        <p className="text-red-800/80 dark:text-red-400/80 text-xs mt-1 leading-relaxed">
                                            Los nuevos usuarios están siendo dirigidos al plan de S/ 9.90 por error.
                                            Actualiza <code className="bg-red-100 dark:bg-red-900/50 px-1 rounded text-[10px]">REGULAR_MONTHLY_LINK</code> urgentemente.
                                        </p>
                                        {!isPWA && (
                                            <a
                                                href="https://www.mercadopago.com.pe/subscription-plans/list"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 mt-3 text-xs font-bold text-red-700 dark:text-red-300 hover:underline"
                                            >
                                                <ExternalLink size={12} />
                                                Ir a MercadoPago → Planes de suscripción
                                            </a>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Top Categories (si existen) */}
                            {data?.top_categories && data.top_categories.length > 0 && (
                                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800">
                                    <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4">Categorías más usadas</h3>
                                    <div className="flex flex-wrap gap-2">
                                        {data.top_categories.slice(0, 8).map((c) => (
                                            <span key={c.name} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-gray-700 dark:text-gray-300">
                                                {c.name} <span className="text-gray-400 dark:text-gray-500">({c.usage_count})</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Search & Actions Bar */}
                            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xl p-3 rounded-3xl sm:rounded-[1.5rem] border border-white/20 dark:border-slate-800 sticky top-20 lg:top-4 z-40 shadow-lg">
                                <div className="flex items-center gap-4 flex-1">
                                    <div className="relative group flex-1 max-w-md">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-primary-500 transition-colors" />
                                        <input
                                            type="text"
                                            placeholder="Buscar por email o nombre..."
                                            value={searchTerm}
                                            onChange={e => setSearchTerm(e.target.value)}
                                            className="w-full h-12 pl-12 rounded-xl bg-transparent font-bold text-xs outline-none text-gray-900 dark:text-white placeholder:text-gray-400"
                                        />
                                    </div>

                                    {/* Status Filter Pillbox */}
                                    <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl gap-1 overflow-x-auto no-scrollbar">
                                        {(['all', 'active', 'passive', 'churned'] as const).map((s) => (
                                            <button
                                                key={s}
                                                onClick={() => setStatusFilter(s)}
                                                className={cn(
                                                    "px-3 sm:px-4 py-2 rounded-lg text-[8px] sm:text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                                                    statusFilter === s
                                                        ? "bg-white dark:bg-slate-700 text-primary-600 shadow-sm"
                                                        : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                                                )}
                                            >
                                                {s === 'all' ? 'Todos' : s === 'active' ? 'Activos' : s === 'passive' ? 'Pasivos' : 'Riesgo'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Button
                                        onClick={async () => { setRefreshing(true); await fetchData(true); setRefreshing(false) }}
                                        variant="ghost"
                                        size="icon"
                                        disabled={refreshing}
                                        className="h-10 w-10 rounded-xl text-gray-500 hover:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 disabled:opacity-60"
                                        title="Refrescar datos"
                                    >
                                        <RefreshCw size={18} className={refreshing ? 'animate-spin' : ''} />
                                    </Button>
                                    <Button
                                        onClick={handleExportExcel}
                                        disabled={exportingExcel}
                                        className="h-10 px-6 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-black uppercase tracking-widest text-[10px] hover:scale-105 transition-transform disabled:opacity-60 flex items-center gap-2"
                                    >
                                        {exportingExcel ? <Loader2 size={16} className="animate-spin" /> : <Download size={14} />}
                                        <span>{exportingExcel ? 'Exportando...' : 'Excel'}</span>
                                    </Button>
                                </div>
                            </div>

                            {/* User Table */}
                            <div className="bg-white dark:bg-slate-900 rounded-3xl sm:rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-800">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-gray-100 dark:border-slate-800">
                                                <th
                                                    className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] cursor-pointer hover:text-primary-500 transition-colors"
                                                    onClick={() => {
                                                        if (sortField === 'joined_at') {
                                                            setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')
                                                        } else {
                                                            setSortField('joined_at')
                                                            setSortOrder('desc')
                                                        }
                                                    }}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        Usuario
                                                        {sortField === 'joined_at' && (sortOrder === 'desc' ? '↓' : '↑')}
                                                    </div>
                                                </th>
                                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Estatus</th>
                                                <th
                                                    className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] cursor-pointer hover:text-primary-500 transition-colors"
                                                    onClick={() => {
                                                        if (sortField === 'last_seen') {
                                                            setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')
                                                        } else {
                                                            setSortField('last_seen')
                                                            setSortOrder('desc')
                                                        }
                                                    }}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        Actividad
                                                        {sortField === 'last_seen' && (sortOrder === 'desc' ? '↓' : '↑')}
                                                    </div>
                                                </th>
                                                <th className="p-6 text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-50 dark:divide-slate-800/50">
                                            {paginatedUsers.map(user => (
                                                <tr key={user.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                                    <td className="p-6">
                                                        <div className="flex items-center gap-4">
                                                            <div className={cn(
                                                                "h-10 w-10 rounded-xl flex items-center justify-center text-xs font-black shadow-lg",
                                                                user.is_premium ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                                                            )}>
                                                                {user.email.substring(0, 2).toUpperCase()}
                                                            </div>
                                                            <div>
                                                                <p className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2 flex-wrap">
                                                                    {user.full_name || user.email.split('@')[0]}
                                                                    {user.joint_role === 'owner' && (
                                                                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-300 dark:border-purple-800">
                                                                            👑 Titular Pareja
                                                                        </span>
                                                                    )}
                                                                    {user.joint_role === 'member' && (
                                                                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                                                                            🔗 Invitado Pareja
                                                                        </span>
                                                                    )}
                                                                    {user.is_whale && <span className="text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded-full">WHALE 🐋</span>}
                                                                </p>
                                                                <p className="text-xs text-gray-400 font-medium">{user.email}</p>
                                                                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                                                    <SubscriptionSourceBadge
                                                                        source={user.subscription_source}
                                                                        isAdmin={user.is_admin}
                                                                        planType={user.plan_type}
                                                                        isPremium={user.is_premium}
                                                                        jointRole={user.joint_role}
                                                                        isExpired={user.subscription_end_date ? new Date(user.subscription_end_date) <= new Date() : false}
                                                                    />
                                                                    {user.subscription_tier && user.subscription_tier !== 'basic' && (
                                                                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-500">
                                                                            • {user.subscription_tier === 'controlatodo' ? 'ControlaTodo' : 'Pro'}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {user.partner_email && (
                                                                    <p className="text-[9px] font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                                                                        {user.joint_role === 'owner' ? `↳ Pareja: ${user.partner_email}` : `↳ Titular: ${user.partner_email}`}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-6">
                                                        <div className="space-y-1">
                                                            <div className={cn(
                                                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                                                                user.status === 'active' ? "bg-emerald-100 text-emerald-600" :
                                                                    user.status === 'passive' ? "bg-amber-100 text-amber-600" : "bg-red-100 text-red-600"
                                                            )}>
                                                                <span className={cn("h-1.5 w-1.5 rounded-full", user.status === 'active' ? "bg-emerald-500 animate-pulse" : "bg-current")} />
                                                                {user.status === 'active' ? 'Activo' : user.status === 'passive' ? 'Pasivo' : 'Riesgo'}
                                                            </div>
                                                            <p className="text-[10px] text-gray-400 pl-1">
                                                                Hace {user.last_seen ? format(new Date(user.last_seen), 'dd/MM HH:mm') : 'Nunca'}
                                                            </p>
                                                        </div>
                                                    </td>
                                                    <td className="p-6">
                                                        <div className="flex gap-4 text-xs font-bold text-gray-500">
                                                            <div className="flex flex-col">
                                                                <span className="text-[9px] text-gray-400 uppercase tracking-wider">TXs</span>
                                                                <span className="text-gray-900 dark:text-white">{user.tx_count}</span>
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <span className="text-[9px] text-gray-400 uppercase tracking-wider">Capital</span>
                                                                <span className="text-gray-900 dark:text-white">{formatCurrency(user.net_worth)}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-6 text-right">
                                                        <div className="flex items-center justify-end gap-1 sm:gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                                                            <Button title="Cambiar Email" size="icon" variant="ghost" className="h-8 w-8 text-blue-500 bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 rounded-lg" onClick={() => { setSelectedUserForEmail(user); setEmailInput('') }}><Mail size={14} /></Button>
                                                            <Button title="Resetear Contraseña" size="icon" variant="ghost" className="h-8 w-8 text-amber-500 bg-amber-50 hover:bg-amber-100 dark:bg-amber-900/20 rounded-lg" onClick={() => { setSelectedUserForPassword(user); setPasswordInput('') }}><Lock size={14} /></Button>
                                                            <Button title="Gestionar Premium" size="icon" variant="ghost" className="h-8 w-8 text-indigo-500 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/20 rounded-lg" onClick={() => setSelectedUser(user)}><Crown size={14} /></Button>
                                                            <Button title="Eliminar Usuario" size="icon" variant="ghost" className="h-8 w-8 text-red-500 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 rounded-lg" onClick={() => handleDeleteUser(user)}><Trash2 size={14} /></Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                            {paginatedUsers.length === 0 && (
                                                <tr>
                                                    <td colSpan={4} className="p-10 text-center text-gray-400 text-xs uppercase tracking-widest font-bold">
                                                        No se encontraron comandantes
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                {/* Paginación */}
                                {totalPages > 1 && (
                                    <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 dark:border-slate-800">
                                        <p className="text-xs text-gray-500">
                                            Mostrando {page * PAGE_SIZE + 1}-{Math.min((page + 1) * PAGE_SIZE, filteredAndSortedUsers.length)} de {filteredAndSortedUsers.length}
                                        </p>
                                        <div className="flex gap-2">
                                            <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>Anterior</Button>
                                            <Button variant="ghost" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}>Siguiente</Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {/* --- VIEW: MAINTENANCE --- */}
                    {activeTab === 'maintenance' && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto space-y-8">
                            <div className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl" />
                                <div className="relative z-10 flex flex-col items-center text-center">
                                    <div className="h-20 w-20 bg-white/20 rounded-2xl flex items-center justify-center mb-6 backdrop-blur-md shadow-lg">
                                        <Lock size={40} className="text-white" />
                                    </div>
                                    <h2 className="text-3xl font-black tracking-tight mb-4">Cierre Contable Mensual</h2>
                                    <p className="text-white/80 font-medium mb-8 max-w-sm">
                                        Congela los saldos históricos para optimizar el rendimiento de la aplicación.
                                        Recomendado el día 1 de cada mes.
                                    </p>
                                    <Button
                                        onClick={async () => {
                                            const defaultDate = todayLocal()
                                            const date = prompt("Fecha del Snapshot (YYYY-MM-DD):", defaultDate)
                                            if (!date) return
                                            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                                                toast.error('Formato inválido'); return
                                            }
                                            if (!confirm(`⚠️ ¿CONFIRMAR CIERRE AL ${date}?`)) return

                                            const toastId = toast.loading('Generando Snapshot...')
                                            try {
                                                const { error } = await supabase.rpc('admin_create_monthly_snapshot', { p_snapshot_date: date })
                                                if (error) throw error
                                                toast.success('✅ Cierre Exitoso', { id: toastId })
                                                await fetchSnapshotAudit()
                                            } catch (error: any) {
                                                toast.error(`Error: ${error.message}`, { id: toastId })
                                            }
                                        }}
                                        className="h-14 px-8 bg-white text-orange-600 rounded-xl font-black uppercase tracking-widest hover:bg-orange-50 transition-colors shadow-lg"
                                    >
                                        Generar Snapshot Manual
                                    </Button>
                                </div>
                            </div>

                            <div className="rounded-[2rem] border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-8 shadow-lg">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className="h-12 w-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                            <Database className="text-slate-600 dark:text-slate-300" size={22} />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-black text-gray-900 dark:text-white">Auditoría de snapshots</h3>
                                            <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">
                                                Fechas con filas en <code className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1 rounded">account_snapshots</code> y última escritura.
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={snapshotAuditLoading}
                                        onClick={() => void fetchSnapshotAudit()}
                                        className="rounded-xl gap-2 shrink-0"
                                    >
                                        <RefreshCw size={14} className={snapshotAuditLoading ? 'animate-spin' : ''} />
                                        Actualizar
                                    </Button>
                                </div>

                                {snapshotAuditLoading && snapshotAuditRows.length === 0 ? (
                                    <div className="flex justify-center py-12 text-gray-400">
                                        <Loader2 className="animate-spin" size={28} />
                                    </div>
                                ) : snapshotAuditRows.length === 0 ? (
                                    <p className="text-sm text-gray-500 dark:text-slate-400 text-center py-8">
                                        No hay snapshots en la base de datos o aún no aplicaste la migración <span className="font-mono text-xs">admin_snapshot_audit_summary</span>.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-slate-800">
                                        <table className="w-full text-sm">
                                            <thead>
                                                <tr className="bg-slate-50 dark:bg-slate-800/50 text-left text-[10px] uppercase tracking-wider text-gray-500 dark:text-slate-400">
                                                    <th className="p-3 font-bold">Fecha snapshot</th>
                                                    <th className="p-3 font-bold">Cuentas</th>
                                                    <th className="p-3 font-bold">Última actualización</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {snapshotAuditRows.map((row) => (
                                                    <tr key={row.snapshot_date} className="border-t border-gray-100 dark:border-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                                                        <td className="p-3 font-mono text-xs font-bold text-gray-900 dark:text-white">{row.snapshot_date}</td>
                                                        <td className="p-3 font-bold text-gray-700 dark:text-slate-200">{row.accounts_with_snapshot}</td>
                                                        <td className="p-3 text-xs text-gray-600 dark:text-slate-300">
                                                            {row.last_updated_at
                                                                ? format(new Date(row.last_updated_at), 'dd/MM/yyyy HH:mm')
                                                                : '—'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {/* --- VIEW: ANALYTICS --- */}
                    {activeTab === 'analytics' && data && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <div className="space-y-6">
                                <AdminAnalytics
                                    usersByMonth={data.users_by_month}
                                    activeUsers={data.active_users_daily}
                                />
                            </div>
                        </Suspense>
                    )}

                    {/* --- VIEW: BLOG CMS --- */}
                    {activeTab === 'blog' && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <BlogManager />
                        </Suspense>
                    )}

                    {/* --- VIEW: TOOLS --- */}
                    {activeTab === 'broadcast' && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <BroadcastManager />
                        </Suspense>
                    )}
                    {activeTab === 'categories' && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <CategoryManager />
                        </Suspense>
                    )}
                    {activeTab === 'consents' && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <ConsentsAdmin variant={variant} embedded />
                        </Suspense>
                    )}

                    {/* --- VIEW: GROWTH FUNNEL --- */}
                    {activeTab === 'growth' && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <GrowthFunnelAnalytics />
                        </Suspense>
                    )}

                    {/* --- VIEW: LOGS --- */}
                    {activeTab === 'logs' && (
                        <Suspense fallback={<div className="h-64 flex items-center justify-center"><Loader2 className="animate-spin text-primary-500" size={32} /></div>}>
                            <BehaviorAnalytics />
                        </Suspense>
                    )}

                    {/* --- VIEW: MEMBERSHIPS --- */}
                    {activeTab === 'memberships' && data && (
                        <MembershipManager
                            users={data.users}
                            ov={data.overview}
                            searchTerm={searchTerm}
                            onSearchChange={setSearchTerm}
                            onManageSubscription={setSelectedUser}
                            updating={updating}
                        />
                    )}

                </div>
            </main>

            {/* --- MODALS (Reused Logic, Premium UI) --- */}
            <AnimatePresence>
                {/* Email Modal */}
                {selectedUserForEmail && (
                    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-sm p-8 shadow-2xl">
                            <h3 className="font-black text-xl mb-6">Cambio de Identidad</h3>
                            <p className="text-xs text-gray-500 mb-4 font-bold uppercase">Usuario: {selectedUserForEmail.email}</p>
                            <input
                                type="email"
                                value={emailInput}
                                onChange={e => setEmailInput(e.target.value)}
                                className="w-full h-12 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 mb-4 font-bold outline-none border-2 border-transparent focus:border-blue-500 text-gray-900 dark:text-white"
                                placeholder="Nuevo Email"
                                autoComplete="email"
                            />
                            <div className="flex gap-3">
                                <Button variant="ghost" onClick={() => { setSelectedUserForEmail(null); setEmailInput('') }} className="flex-1 rounded-xl">Cancelar</Button>
                                <Button className="flex-1 bg-blue-600 text-white rounded-xl" onClick={() => emailInput && handleUpdateEmail(selectedUserForEmail.id, emailInput)}>Confirmar</Button>
                            </div>
                        </motion.div>
                    </div>
                )}

                {/* Password Modal */}
                {selectedUserForPassword && (
                    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-sm p-8 shadow-2xl">
                            <h3 className="font-black text-xl mb-6 text-amber-600">Protocolo de Seguridad</h3>
                            <p className="text-xs text-gray-500 mb-4 font-bold uppercase">Resetear clave para: {selectedUserForPassword.email}</p>
                            <input
                                type="password"
                                value={passwordInput}
                                onChange={e => setPasswordInput(e.target.value)}
                                className="w-full h-12 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 mb-4 font-bold outline-none border-2 border-transparent focus:border-amber-500 text-gray-900 dark:text-white"
                                placeholder="Nueva Contraseña (mín. 8 caracteres)"
                                autoComplete="new-password"
                            />
                            {passwordInput.length > 0 && passwordInput.length < 8 && (
                                <p className="text-xs text-amber-600 mb-2">Mínimo 8 caracteres</p>
                            )}
                            <div className="flex gap-3">
                                <Button variant="ghost" onClick={() => { setSelectedUserForPassword(null); setPasswordInput('') }} className="flex-1 rounded-xl">Cancelar</Button>
                                <Button className="flex-1 bg-amber-600 text-white rounded-xl" disabled={passwordInput.length < 8} onClick={() => passwordInput && handleUpdatePassword(selectedUserForPassword.id, passwordInput)}>Restablecer</Button>
                            </div>
                        </motion.div>
                    </div>
                )}

                {/* Sub Modal Modernizado */}
                {selectedUser && (
                    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 15 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 15 }}
                            className="bg-white dark:bg-slate-900 rounded-[2.5rem] w-full max-w-lg p-6 sm:p-8 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-6 my-auto"
                        >
                            {/* Header info */}
                            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                                <div className="flex items-center gap-3.5">
                                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-violet-600 flex items-center justify-center text-white font-black shadow-lg shadow-purple-500/20 text-base shrink-0">
                                        {selectedUser.email.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div>
                                        <h3 className="font-black text-lg text-slate-900 dark:text-white leading-tight">
                                            {selectedUser.full_name || 'Comandante'}
                                        </h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                            {selectedUser.email}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setSelectedUser(null)}
                                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center transition-colors shrink-0"
                                >
                                    ✕
                                </button>
                            </div>

                            {/* Estado actual banner */}
                            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/50 flex items-center justify-between text-xs">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Plan Actual</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {selectedUser.is_admin || selectedUser.plan_type === 'ETERNO' ? 'Plan Eterno 👑' :
                                         !selectedUser.is_premium ? 'Plan Básico ⚪' :
                                         (selectedUser as any).subscription_tier === 'pro' ? 'Plan Pro ⚡' : 'ControlaTodo 💎'}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Vigencia</span>
                                    <span className="font-bold text-slate-700 dark:text-slate-300">
                                        {selectedUser.is_admin || selectedUser.plan_type === 'ETERNO' ? '♾️ Ilimitado' :
                                         selectedUser.subscription_end_date ? (() => {
                                             const d = new Date(`${selectedUser.subscription_end_date.split('T')[0]}T12:00:00`)
                                             const days = differenceInDays(d, new Date())
                                             return days > 0 ? `${format(d, 'dd MMM yyyy', { locale: es })} (${days}d)` : 'Expirado'
                                         })() : 'Sin fecha activa'}
                                    </span>
                                </div>
                            </div>

                            {/* PASO 1: Selector de Nivel */}
                            <div className="space-y-2.5">
                                <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                    <Crown size={14} className="text-indigo-500" />
                                    1. Selecciona el Nivel de Plan
                                </label>
                                <div className="grid grid-cols-3 gap-2.5">
                                    {/* Básico */}
                                    <button
                                        type="button"
                                        onClick={() => setModalTier('basic')}
                                        className={cn(
                                            "p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1",
                                            modalTier === 'basic'
                                                ? "bg-slate-100 dark:bg-slate-800 border-slate-400 text-slate-900 dark:text-white shadow-md ring-2 ring-slate-400/40"
                                                : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                                        )}
                                    >
                                        <span className="text-base">⚪</span>
                                        <span className="text-xs font-black">Básico</span>
                                        <span className="text-[9px] text-slate-400 font-bold">Gratis</span>
                                    </button>

                                    {/* Pro */}
                                    <button
                                        type="button"
                                        onClick={() => setModalTier('pro')}
                                        className={cn(
                                            "p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1",
                                            modalTier === 'pro'
                                                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-900 dark:text-blue-200 shadow-md ring-2 ring-blue-400/40"
                                                : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-blue-300"
                                        )}
                                    >
                                        <span className="text-base">⚡</span>
                                        <span className="text-xs font-black">Plan Pro</span>
                                        <span className="text-[9px] text-blue-600 dark:text-blue-400 font-bold">S/ 9.90</span>
                                    </button>

                                    {/* ControlaTodo */}
                                    <button
                                        type="button"
                                        onClick={() => setModalTier('controlatodo')}
                                        className={cn(
                                            "p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1",
                                            modalTier === 'controlatodo'
                                                ? "bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-900 dark:text-purple-200 shadow-md ring-2 ring-purple-400/40"
                                                : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-purple-300"
                                        )}
                                    >
                                        <span className="text-base">💎</span>
                                        <span className="text-xs font-black">ControlaTodo</span>
                                        <span className="text-[9px] text-purple-600 dark:text-purple-400 font-bold">S/ 24.90</span>
                                    </button>
                                </div>
                            </div>

                            {/* PASO 2: Duración / Vigencia (Solo si es Pro o ControlaTodo) */}
                            {modalTier !== 'basic' && (
                                <div className="space-y-3 pt-2">
                                    <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                                        <Calendar size={14} className="text-purple-500" />
                                        2. Vigencia o Tiempo a Otorgar
                                    </label>

                                    {/* Botón: Mantener vigencia actual si tiene fecha futura */}
                                    {selectedUser.subscription_end_date && new Date(selectedUser.subscription_end_date) > new Date() && (
                                        <button
                                            type="button"
                                            onClick={() => setModalDuration('keep')}
                                            className={cn(
                                                "w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all",
                                                modalDuration === 'keep'
                                                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-emerald-800 dark:text-emerald-300 ring-2 ring-emerald-400/30"
                                                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                                            )}
                                        >
                                            <span className="flex items-center gap-2">
                                                <Check size={14} className={modalDuration === 'keep' ? 'text-emerald-600' : 'opacity-0'} />
                                                Mantener vigencia actual
                                            </span>
                                            <span className="text-[11px] opacity-75">
                                                {format(new Date(`${selectedUser.subscription_end_date.split('T')[0]}T12:00:00`), 'dd/MM/yyyy')}
                                            </span>
                                        </button>
                                    )}

                                    {/* Opciones de adición de tiempo */}
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        {[
                                            { id: '1m', label: '+1 Mes', sub: '30 días' },
                                            { id: '3m', label: '+3 Meses', sub: 'Trimestre' },
                                            { id: '6m', label: '+6 Meses', sub: 'Semestre' },
                                            { id: '12m', label: '+1 Año', sub: '12 meses' },
                                        ].map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => setModalDuration(opt.id as any)}
                                                className={cn(
                                                    "p-2 rounded-xl border text-center transition-all flex flex-col items-center",
                                                    modalDuration === opt.id
                                                        ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-400/30 font-black"
                                                        : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold hover:bg-slate-100"
                                                )}
                                            >
                                                <span className="text-xs">{opt.label}</span>
                                                <span className="text-[9px] opacity-70">{opt.sub}</span>
                                            </button>
                                        ))}
                                    </div>

                                    {/* Fecha personalizada */}
                                    <div className="relative">
                                        <div className={cn(
                                            "flex items-center gap-2 p-2.5 rounded-xl border transition-all",
                                            modalDuration === 'custom'
                                                ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 ring-2 ring-indigo-400/30"
                                                : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700"
                                        )}>
                                            <Calendar size={14} className="text-slate-400" />
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Fecha exacta:</span>
                                            <input
                                                type="date"
                                                value={modalCustomDate}
                                                onChange={(e) => {
                                                    setModalCustomDate(e.target.value)
                                                    setModalDuration('custom')
                                                }}
                                                className="flex-1 bg-transparent text-xs font-bold outline-none text-slate-900 dark:text-white"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Botones de acción */}
                            <div className="space-y-2 pt-2">
                                <Button
                                    disabled={updating}
                                    onClick={handleApplySubscription}
                                    className={cn(
                                        "w-full h-12 rounded-2xl font-black text-sm text-white shadow-lg transition-all flex items-center justify-center gap-2",
                                        modalTier === 'basic'
                                            ? "bg-red-600 hover:bg-red-700 shadow-red-500/20"
                                            : "bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-700 hover:from-indigo-700 hover:to-violet-800 shadow-indigo-500/25"
                                    )}
                                >
                                    {updating ? <Loader2 className="animate-spin" size={16} /> : (
                                        modalTier === 'basic' ? '🔻 Confirmar y Degradar a Plan Básico' :
                                        modalTier === 'pro' ? '⚡ Guardar y Aplicar Plan Pro' : '💎 Guardar y Aplicar ControlaTodo'
                                    )}
                                </Button>
                                <Button
                                    variant="ghost"
                                    disabled={updating}
                                    onClick={() => setSelectedUser(null)}
                                    className="w-full text-xs font-bold rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white"
                                >
                                    Cancelar Operación
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}

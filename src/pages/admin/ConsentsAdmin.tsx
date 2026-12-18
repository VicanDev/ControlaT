import { useState, useEffect } from 'react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import {
    FileDown,
    Search,
    CheckCircle,
    XCircle,
    Calendar,
    Globe,
    Monitor,
    Shield,
    Filter,
    RefreshCw,
    ChevronLeft,
} from 'lucide-react'
import { consentService, type ConsentWithUser } from '@/services/consents'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Link } from 'react-router-dom'
import { ScreenHeader } from '@/ui-next/components/ScreenHeader'

export interface ConsentsAdminProps {
    variant?: 'default' | 'next'
    /** Dentro de AdminDashboard (pestaña); oculta cabecera de página completa */
    embedded?: boolean
}

export default function ConsentsAdmin({ variant = 'default', embedded = false }: ConsentsAdminProps) {
    const isNext = variant === 'next'
    const [consents, setConsents] = useState<ConsentWithUser[]>([])
    const [filteredConsents, setFilteredConsents] = useState<ConsentWithUser[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [filterRevoked, setFilterRevoked] = useState<'all' | 'active' | 'revoked'>('all')

    useEffect(() => {
        loadConsents()
    }, [])

    useEffect(() => {
        filterConsents()
    }, [consents, searchTerm, filterRevoked])

    const loadConsents = async () => {
        setLoading(true)
        try {
            const data = await consentService.getAllConsents()
            setConsents(data)
        } catch (error) {
            toast.error('Error al cargar consentimientos')
        } finally {
            setLoading(false)
        }
    }

    const filterConsents = () => {
        let filtered = consents

        // Filter by search term
        if (searchTerm) {
            filtered = filtered.filter(c =>
                c.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                c.ip_address?.toLowerCase().includes(searchTerm.toLowerCase())
            )
        }

        // Filter by revocation status
        if (filterRevoked === 'active') {
            filtered = filtered.filter(c => !c.revoked_at)
        } else if (filterRevoked === 'revoked') {
            filtered = filtered.filter(c => c.revoked_at)
        }

        setFilteredConsents(filtered)
    }

    const handleExport = async () => {
        if (filteredConsents.length === 0) {
            toast.error('No hay datos para exportar')
            return
        }

        // Dynamic import to reduce initial bundle size
        const ExcelJS = (await import('exceljs')).default;
        const workbook = new ExcelJS.Workbook()
        const worksheet = workbook.addWorksheet('Consentimientos')

        // Define columns
        worksheet.columns = [
            { header: 'ID Registro', key: 'id', width: 36 },
            { header: 'Usuario', key: 'email', width: 30 },
            { header: 'ID Usuario', key: 'user_id', width: 36 },
            { header: 'Términos', key: 'terms', width: 15 },
            { header: 'Privacidad', key: 'privacy', width: 15 },
            { header: 'Cookies', key: 'cookies', width: 15 },
            { header: 'Versión T&C', key: 'terms_version', width: 10 },
            { header: 'Versión Priv', key: 'privacy_version', width: 10 },
            { header: 'Fecha Hora', key: 'timestamp', width: 22 },
            { header: 'IP', key: 'ip', width: 18 },
            { header: 'Navegador', key: 'agent', width: 40 },
            { header: 'Estado', key: 'status', width: 12 },
            { header: 'Fecha Revocación', key: 'revoked', width: 20 }
        ]

        // Add rows
        filteredConsents.forEach(c => {
            worksheet.addRow({
                id: c.id,
                email: c.user_email,
                user_id: c.user_id,
                terms: c.terms_accepted ? '✅ Aceptado' : '❌ No',
                privacy: c.privacy_accepted ? '✅ Aceptado' : '❌ No',
                cookies: c.cookies_accepted ? '✅ Aceptado' : '❌ No',
                terms_version: c.terms_version,
                privacy_version: c.privacy_version,
                timestamp: format(new Date(c.consent_timestamp), 'dd/MM/yyyy HH:mm:ss', { locale: es }),
                ip: c.ip_address || 'N/A',
                agent: c.user_agent || 'N/A',
                status: c.revoked_at ? 'REVOCADO' : 'VIGENTE',
                revoked: c.revoked_at ? format(new Date(c.revoked_at), 'dd/MM/yyyy HH:mm', { locale: es }) : '-'
            })
        })

        // Style header row
        worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 }
        worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0F172A' }
        }
        worksheet.getRow(1).alignment = { horizontal: 'center', vertical: 'middle' }
        worksheet.getRow(1).border = {
            top: { style: 'medium' },
            bottom: { style: 'medium' }
        }

        // Download file
        const buffer = await workbook.xlsx.writeBuffer()
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
        const url = window.URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `Legal_Consentimientos_${format(new Date(), 'yyyy-MM-dd_HHmm')}.xlsx`
        link.click()
        window.URL.revokeObjectURL(url)

        toast.success(`✅ Reporte Excel Premium generado (${filteredConsents.length} registros)`)
    }

    const stats = {
        total: consents.length,
        active: consents.filter(c => !c.revoked_at).length,
        revoked: consents.filter(c => c.revoked_at).length,
        withCookies: consents.filter(c => c.cookies_accepted).length
    }

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-[400px]">
                <div
                    className={
                        isNext
                            ? 'animate-spin rounded-full h-12 w-12 border-2 border-primary-500 border-t-transparent'
                            : 'animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600'
                    }
                />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {!embedded && isNext && (
                <>
                    <Link
                        to="/admin"
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
                    >
                        <ChevronLeft size={18} strokeWidth={2.25} />
                        Centro de comando
                    </Link>
                    <ScreenHeader
                        title="Registro de consentimientos"
                        subtitle="Auditoría Ley 29733 · usuarios"
                        icon={<Shield size={22} className="text-primary-500" />}
                        showBack
                    />
                </>
            )}
            {!embedded && !isNext && (
                <div>
                    <h1 className="text-3xl font-bold text-zinc-900 dark:text-white mb-2">
                        📋 Registro de Consentimientos
                    </h1>
                    <p className="text-zinc-600 dark:text-zinc-400">
                        Control y auditoría de consentimientos legales de usuarios (Ley 29733)
                    </p>
                </div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                            <Shield className="text-blue-600 dark:text-blue-400" size={24} />
                        </div>
                        <div>
                            <p className="text-sm text-zinc-600 dark:text-zinc-400">Total Registros</p>
                            <p className="text-2xl font-bold text-zinc-900 dark:text-white">{stats.total}</p>
                        </div>
                    </div>
                </Card>

                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg">
                            <CheckCircle className="text-emerald-600 dark:text-emerald-400" size={24} />
                        </div>
                        <div>
                            <p className="text-sm text-zinc-600 dark:text-zinc-400">Activos</p>
                            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{stats.active}</p>
                        </div>
                    </div>
                </Card>

                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-lg">
                            <XCircle className="text-red-600 dark:text-red-400" size={24} />
                        </div>
                        <div>
                            <p className="text-sm text-zinc-600 dark:text-zinc-400">Revocados</p>
                            <p className="text-2xl font-bold text-red-600 dark:text-red-400">{stats.revoked}</p>
                        </div>
                    </div>
                </Card>

                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                            <Monitor className="text-purple-600 dark:text-purple-400" size={24} />
                        </div>
                        <div>
                            <p className="text-sm text-zinc-600 dark:text-zinc-400">Con Cookies</p>
                            <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{stats.withCookies}</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Filters */}
            <Card className="p-6">
                <div className="flex flex-col md:flex-row gap-4">
                    {/* Search */}
                    <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={20} />
                        <Input
                            value={searchTerm}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                            placeholder="Buscar por email, ID o IP..."
                            className="pl-10"
                        />
                    </div>

                    {/* Filter by status */}
                    <div className="flex items-center gap-2">
                        <Filter size={20} className="text-zinc-400" />
                        <select
                            value={filterRevoked}
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterRevoked(e.target.value as any)}
                            className="px-4 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white"
                        >
                            <option value="all">Todos</option>
                            <option value="active">Solo Activos</option>
                            <option value="revoked">Solo Revocados</option>
                        </select>
                    </div>

                    {/* Export Button */}
                    <Button
                        onClick={handleExport}
                        variant="outline"
                        className="gap-2"
                        disabled={filteredConsents.length === 0}
                    >
                        <FileDown size={18} />
                        Exportar CSV ({filteredConsents.length})
                    </Button>

                    {/* Refresh */}
                    <Button
                        onClick={loadConsents}
                        variant="outline"
                        className="gap-2"
                    >
                        <RefreshCw size={18} />
                        Recargar
                    </Button>
                </div>
            </Card>

            {/* Table */}
            <Card>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-700">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    Usuario
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    T&C
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    Privacidad
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    Cookies
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    Versiones
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    Fecha
                                </th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    IP / Navegador
                                </th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase">
                                    Estado
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
                            {filteredConsents.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                                        No se encontraron consentimientos
                                    </td>
                                </tr>
                            ) : (
                                filteredConsents.map((consent) => (
                                    <tr
                                        key={consent.id}
                                        className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
                                    >
                                        <td className="px-4 py-3">
                                            <div>
                                                <p className="text-sm font-medium text-zinc-900 dark:text-white">
                                                    {consent.user_email}
                                                </p>
                                                <p className="text-xs text-zinc-500 font-mono">
                                                    {consent.user_id.substring(0, 8)}...
                                                </p>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {consent.terms_accepted ? (
                                                <CheckCircle className="inline text-emerald-500" size={20} />
                                            ) : (
                                                <XCircle className="inline text-red-500" size={20} />
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {consent.privacy_accepted ? (
                                                <CheckCircle className="inline text-emerald-500" size={20} />
                                            ) : (
                                                <XCircle className="inline text-red-500" size={20} />
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {consent.cookies_accepted ? (
                                                <CheckCircle className="inline text-emerald-500" size={20} />
                                            ) : (
                                                <XCircle className="inline text-zinc-300 dark:text-zinc-600" size={20} />
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="text-xs space-y-1">
                                                <div className="flex items-center gap-1">
                                                    <span className="text-zinc-500">T&C:</span>
                                                    <span className="font-mono text-zinc-900 dark:text-white">
                                                        v{consent.terms_version}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <span className="text-zinc-500">Priv:</span>
                                                    <span className="font-mono text-zinc-900 dark:text-white">
                                                        v{consent.privacy_version}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2 text-xs">
                                                <Calendar size={14} className="text-zinc-400" />
                                                <div>
                                                    <p className="text-zinc-900 dark:text-white">
                                                        {format(new Date(consent.consent_timestamp), 'dd/MM/yyyy', { locale: es })}
                                                    </p>
                                                    <p className="text-zinc-500">
                                                        {format(new Date(consent.consent_timestamp), 'HH:mm:ss')}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-1 text-xs">
                                                    <Globe size={12} className="text-zinc-400" />
                                                    <span className="font-mono text-zinc-600 dark:text-zinc-400">
                                                        {consent.ip_address || 'N/A'}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1 text-xs">
                                                    <Monitor size={12} className="text-zinc-400" />
                                                    <span className="text-zinc-500 truncate max-w-[200px]" title={consent.user_agent || ''}>
                                                        {consent.user_agent ?
                                                            (consent.user_agent.includes('Chrome') ? 'Chrome' :
                                                                consent.user_agent.includes('Firefox') ? 'Firefox' :
                                                                    consent.user_agent.includes('Safari') ? 'Safari' :
                                                                        consent.user_agent.includes('Edge') ? 'Edge' : 'Otro')
                                                            : 'N/A'
                                                        }
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            {consent.revoked_at ? (
                                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                                                    Revocado
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                                                    Activo
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        Mostrando <strong>{filteredConsents.length}</strong> de <strong>{stats.total}</strong> registros totales
                    </p>
                </div>
            </Card>

            {/* Legal Notice */}
            <Card className="p-4 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
                <div className="flex items-start gap-3">
                    <Shield className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-1" size={20} />
                    <div className="text-xs text-blue-800 dark:text-blue-200">
                        <p className="font-semibold mb-1">⚖️ Cumplimiento Legal</p>
                        <p>
                            Estos registros cumplen con la <strong>Ley N° 29733 (Protección de Datos Personales - Perú)</strong> y
                            pueden ser requeridos por autoridades. Mantén respaldos seguros y no compartas externamente.
                        </p>
                    </div>
                </div>
            </Card>
        </div>
    )
}

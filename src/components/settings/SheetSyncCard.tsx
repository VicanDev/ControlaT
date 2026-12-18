import { useState, useEffect } from 'react'
import { 
    FileSpreadsheet, 
    ExternalLink, 
    RefreshCw, 
    Lock, 
    Sparkles, 
    CheckCircle2, 
    Unlink,
    Zap,
    ShieldCheck
} from 'lucide-react'
import { googleSheetsOAuthService, type GoogleSheetsConnection } from '../../services/googleSheetsOAuth'
import { usePlan } from '../../hooks/usePlan'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'

interface SheetSyncCardProps {
    userName?: string
}

export function SheetSyncCard({ userName }: SheetSyncCardProps) {
    const { hasSheetSync } = usePlan()
    const [connection, setConnection] = useState<GoogleSheetsConnection>({
        isConnected: false,
        googleEmail: null,
        spreadsheetId: null,
        spreadsheetUrl: null,
        isSyncing: false,
        lastSyncedAt: null
    })
    const [loading, setLoading] = useState(false)
    const [connecting, setConnecting] = useState(false)
    const [syncing, setSyncing] = useState(false)

    // Cargar estado de conexión al montar
    useEffect(() => {
        if (!hasSheetSync) return
        loadStatus()
    }, [hasSheetSync])

    const loadStatus = async () => {
        setLoading(true)
        const status = await googleSheetsOAuthService.getStatus()
        setConnection(status)
        setLoading(false)
    }

    const handleStartConnect = async () => {
        setConnecting(true)
        try {
            await googleSheetsOAuthService.startConnect()
        } catch (err: any) {
            toast.error(err?.message || 'Error al iniciar conexión con Google')
            setConnecting(false)
        }
    }

    const handleSyncNow = async () => {
        setSyncing(true)
        try {
            await googleSheetsOAuthService.syncNow()
            toast.success('Tu hoja de Google Sheets está 100% actualizada ⚡')
            await loadStatus()
        } catch (err: any) {
            toast.error(err?.message || 'Error al sincronizar')
        } finally {
            setSyncing(false)
        }
    }

    const handleDisconnect = async () => {
        if (!confirm('¿Deseas desconectar tu cuenta de Google Sheets? Tu hoja existente en Google Drive no se borrará, pero dejará de actualizarse.')) {
            return
        }
        await googleSheetsOAuthService.disconnect()
        setConnection({
            isConnected: false,
            googleEmail: null,
            spreadsheetId: null,
            spreadsheetUrl: null,
            isSyncing: false,
            lastSyncedAt: null
        })
        toast.success('Cuenta de Google Sheets desconectada.')
    }

    // ─────────────────────────────────────────────────────────────────
    // CASO 1: USUARIO EN PLAN BÁSICO (Bloqueado)
    // ─────────────────────────────────────────────────────────────────
    if (!hasSheetSync) {
        return (
            <div className="relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-slate-900/90 via-slate-900/60 to-emerald-950/20 p-6 backdrop-blur-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="flex items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <FileSpreadsheet className="h-6 w-6" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-lg font-bold text-white">Google Sheets en Tiempo Real</h3>
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
                                    <Sparkles className="h-3 w-3" /> Plan Pro & ControlaTodo
                                </span>
                            </div>
                            <p className="mt-1 text-sm text-slate-400 max-w-xl">
                                Conecta tus finanzas en 1 solo clic. Cada gasto que anotes en la app o por WhatsApp se refleja automáticamente en tu Google Drive con los 7 módulos (Dashboard, Movimientos, Presupuestos, Suscripciones, Deudas, Metas y Cuentas).
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <Link
                            to="/pricing"
                            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
                        >
                            <Lock className="h-4 w-4" /> Activar con Plan Pro
                        </Link>
                    </div>
                </div>
            </div>
        )
    }

    // ─────────────────────────────────────────────────────────────────
    // CASO 2: USUARIO CON PLAN ACTIVO (Experiencia 100% Cloud en Tiempo Real)
    // ─────────────────────────────────────────────────────────────────
    const modules = [
        'Dashboard Ejecutivo',
        'Movimientos',
        'Presupuestos',
        'Suscripciones',
        'Deudas y Cobros',
        'Metas de Ahorro',
        'Cuentas y Saldos'
    ]

    return (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 backdrop-blur-xl shadow-xl">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
                <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        <FileSpreadsheet className="h-6 w-6" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-lg font-bold text-white">Google Sheets en Tiempo Real</h3>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/30">
                                <Sparkles className="h-3.5 w-3.5" /> Sincronización Automática
                            </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                            Tus 7 módulos siempre sincronizados automáticamente en tu Google Drive sin mover un dedo.
                        </p>
                    </div>
                </div>

                {connection.isConnected && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/30 self-start md:self-auto">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Conectado a Google Drive
                    </span>
                )}
            </div>

            {/* Contenido Principal */}
            <div className="mt-6">
                {connection.isConnected ? (
                    // ─── ESTADO: CONECTADO ───
                    <div className="rounded-xl border border-emerald-500/20 bg-slate-950/60 p-5 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                                    <span>Hoja Maestra de {userName || 'ControlaT'}</span>
                                </h4>
                                <p className="mt-1 text-xs text-slate-400">
                                    Vinculada a <span className="font-medium text-emerald-400">{connection.googleEmail || 'tu cuenta de Google'}</span>. Se actualiza sola cada vez que anotas un gasto desde la Web, la App Android o WhatsApp.
                                </p>
                            </div>
                        </div>

                        {/* Píldoras de los 7 módulos sincronizados */}
                        <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                                Módulos sincronizados en tiempo real:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {modules.map((mod) => (
                                    <span
                                        key={mod}
                                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 border border-slate-700/60"
                                    >
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                        {mod}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Botones de acción */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
                            <a
                                href={connection.spreadsheetUrl || 'https://drive.google.com'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 px-5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition-all hover:scale-[1.01] active:scale-[0.99]"
                            >
                                <ExternalLink className="h-4 w-4" />
                                Abrir mi Hoja en Google Drive
                            </a>

                            <div className="flex items-center justify-between sm:justify-end gap-3 text-xs">
                                <button
                                    onClick={handleSyncNow}
                                    disabled={syncing}
                                    className="text-slate-400 hover:text-emerald-400 inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg hover:bg-slate-800/50 transition-colors disabled:opacity-50"
                                >
                                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin text-emerald-400' : ''}`} />
                                    {syncing ? 'Sincronizando...' : 'Sincronizar ahora'}
                                </button>

                                <button
                                    onClick={handleDisconnect}
                                    className="text-slate-500 hover:text-rose-400 inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg hover:bg-rose-500/10 transition-colors"
                                >
                                    <Unlink className="h-3.5 w-3.5" />
                                    Desconectar
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    // ─── ESTADO: NO CONECTADO (1 CLIC) ───
                    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-3 max-w-xl">
                            <div>
                                <h4 className="text-base font-bold text-white">Conecta tu Google Drive en 1 solo clic</h4>
                                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                                    Crearemos una hoja de cálculo oficial en tu Google Drive con diseño ejecutivo, fórmulas precargadas y gráficos interactivos con tus 7 módulos financieros.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                                <div className="flex items-center gap-2 text-xs text-slate-300">
                                    <Zap className="h-4 w-4 text-emerald-400 shrink-0" />
                                    <span>Tiempo real (Web, App, WhatsApp)</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-slate-300">
                                    <FileSpreadsheet className="h-4 w-4 text-emerald-400 shrink-0" />
                                    <span>7 módulos y Dashboard ejecutivo</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-slate-300">
                                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                                    <span>100% privado en tu Drive</span>
                                </div>
                            </div>
                        </div>

                        <div className="shrink-0">
                            <button
                                onClick={handleStartConnect}
                                disabled={connecting || loading}
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-white hover:bg-slate-100 py-3 px-6 text-sm font-bold text-slate-900 shadow-lg shadow-white/10 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                            >
                                <svg className="h-5 w-5" viewBox="0 0 24 24">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                                </svg>
                                {connecting ? 'Conectando...' : 'Conectar con Google Sheets (1 Clic)'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}


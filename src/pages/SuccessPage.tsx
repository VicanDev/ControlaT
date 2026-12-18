/**
 * =====================================================
 * CONTROLAT - Página de Éxito (Miembro Fundador)
 * Vista minimalista: bienvenida + confirmación Dream Team
 * Solo texto y CSS
 * =====================================================
 */

import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useProfile } from '../context/ProfileContext'
import { useAuth } from '../context/AuthContext'
import { useReferralCode } from '../hooks/useReferralCode'
import { CheckCircle2, Sparkles, Gift } from 'lucide-react'
import { analyticsService } from '../services/analytics'
import { ANALYTICS_EVENTS } from '../constants/analyticsEvents'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { Card } from '../ui-next/components/Card'

interface SuccessPageProps {
    variant?: 'default' | 'next'
}

export default function SuccessPage({ variant = 'default' }: SuccessPageProps) {
    const isNext = variant === 'next'
    const { user } = useAuth()
    const { isPremium, loading } = useProfile()
    const { code } = useReferralCode(user?.id)
    const navigate = useNavigate()
    const trackedConversion = useRef(false)

    useEffect(() => {
        if (isPremium && !trackedConversion.current) {
            trackedConversion.current = true
            analyticsService.trackEvent(ANALYTICS_EVENTS.PREMIUM_ACTIVATED, { source: 'success_page' })
        }
    }, [isPremium])

    useEffect(() => {
        if (loading) return
        if (!isPremium) {
            // Webhook puede no haber procesado aún; dar unos segundos
            const t = setTimeout(() => navigate('/vista-general'), 5000)
            return () => clearTimeout(t)
        }
    }, [isPremium, loading, navigate])

    if (loading) {
        if (isNext) {
            return (
                <div className="space-y-4 pb-8">
                    <div className="h-10 w-48 rounded-xl bg-gray-100 dark:bg-slate-800 animate-pulse" />
                    <div className="h-32 rounded-3xl bg-gray-100 dark:bg-slate-800 animate-pulse" />
                </div>
            )
        }
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
                <div className="animate-pulse text-slate-400 text-sm">Procesando...</div>
            </div>
        )
    }

    if (!isPremium) {
        if (isNext) {
            return (
                <div className="space-y-6 pb-8">
                    <ScreenHeader
                        title="Confirmando suscripción"
                        subtitle="Un momento mientras verificamos tu pago"
                        icon={<CheckCircle2 size={22} className="text-primary-500" />}
                        showBack
                    />
                    <Card>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                            Procesando tu suscripción. Te redirigiremos en unos segundos.
                        </p>
                        <Link
                            to="/vista-general"
                            className="inline-flex text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
                        >
                            Ir al inicio
                        </Link>
                    </Card>
                </div>
            )
        }
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 text-center">
                <p className="text-slate-600 dark:text-slate-400 text-sm mb-4">
                    Procesando tu suscripción. Te redirigiremos en unos segundos.
                </p>
                <Link to="/vista-general" className="text-emerald-600 dark:text-emerald-400 text-sm font-medium hover:underline">
                    Ir al Dashboard
                </Link>
            </div>
        )
    }

    if (isNext) {
        return (
            <div className="space-y-6 pb-8 max-w-lg mx-auto">
                <ScreenHeader
                    title="¡Bienvenido a Premium!"
                    subtitle="Tu suscripción está activa"
                    icon={<CheckCircle2 size={22} className="text-primary-500" />}
                    showBack
                />

                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    Tu suscripción se ha procesado con éxito y tu cuenta ha sido actualizada.
                </p>

                <Card padding="lg">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3">
                        Qué tienes activo ahora
                    </p>
                    <ul className="space-y-2 text-sm text-gray-800 dark:text-gray-200">
                        <li>Detección de gastos que se te escapan</li>
                        <li>Avisos de cuántos días te alcanza el dinero</li>
                        <li>Alertas de suscripciones y ahorros posibles</li>
                        <li>Simulador «¿qué pasaría si?» sin tocar tu cuenta</li>
                        <li>Exportar todos tus datos cuando quieras</li>
                    </ul>
                </Card>

                <p className="text-xs text-center text-gray-500 dark:text-gray-400">Menos sorpresas, más control</p>

                {code && (
                    <Card className="border-amber-200/80 dark:border-amber-800/40 bg-amber-50/40 dark:bg-amber-950/20">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
                                <Gift size={20} className="text-amber-600 dark:text-amber-400" />
                            </div>
                            <div className="min-w-0 text-left">
                                <p className="text-sm font-bold text-amber-900 dark:text-amber-100">
                                    ¡Ganaste tu primer código de referido!
                                </p>
                                <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                                    Compártelo para ganar meses gratis.
                                </p>
                                <p className="font-mono text-sm font-bold text-amber-900 dark:text-amber-200 mt-2 break-all">{code}</p>
                            </div>
                        </div>
                    </Card>
                )}

                <Link
                    to="/vista-general"
                    className="inline-flex items-center justify-center gap-2 w-full px-6 py-3.5 rounded-2xl font-bold text-sm bg-primary-600 hover:bg-primary-700 dark:bg-primary-500 dark:hover:bg-primary-600 text-white shadow-lg shadow-primary-600/25 transition-colors"
                >
                    <Sparkles size={18} />
                    Ver mis insights
                </Link>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-6 py-12">
            <div className="max-w-md w-full space-y-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={32} className="text-emerald-600 dark:text-emerald-400" strokeWidth={2} />
                </div>

                <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                        ¡Bienvenido a Premium!
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 text-base leading-relaxed">
                        Tu suscripción se ha procesado con éxito y tu cuenta ha sido actualizada.
                    </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 p-6 text-left">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                        Qué tienes activo ahora
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                        <li>Detección de gastos que se te escapan</li>
                        <li>Avisos de cuántos días te alcanza el dinero</li>
                        <li>Alertas de suscripciones y ahorros posibles</li>
                        <li>Simulador «¿qué pasaría si?» sin tocar tu cuenta</li>
                        <li>Exportar todos tus datos cuando quieras</li>
                    </ul>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                    Menos sorpresas, más control
                </p>

                {code && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex items-center gap-3 text-left">
                        <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
                            <Gift size={20} className="text-amber-600 dark:text-amber-400" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                                ¡Ganaste tu primer código de referido!
                            </p>
                            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                                Compártelo para ganar meses gratis.
                            </p>
                            <p className="font-mono text-sm font-bold text-amber-800 dark:text-amber-200 mt-2">{code}</p>
                        </div>
                    </div>
                )}

                <Link
                    to="/vista-general"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
                >
                    <Sparkles size={16} />
                    Ver mis insights
                </Link>
            </div>
        </div>
    )
}

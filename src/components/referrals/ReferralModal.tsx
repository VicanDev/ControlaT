import { useEffect, useState, useCallback } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useProfile } from '@/context/ProfileContext'
import { usePlan } from '@/hooks/usePlan'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { referralService, type ReferralSummary, type ClaimReferralRewardResult } from '@/services/referrals'
import { toast } from 'react-hot-toast'
import { isIOS } from '@/utils/device'
import { Crown, CheckCircle2, AlertTriangle } from 'lucide-react'

interface ReferralModalProps {
    isOpen: boolean
    onClose: () => void
}

export function ReferralModal({ isOpen, onClose }: ReferralModalProps) {
    const { user } = useAuth()
    const { profile } = useProfile()
    const { isControlaTodo } = usePlan()
    const [summary, setSummary] = useState<ReferralSummary>({ total: 0, qualified: 0, has_claimed: false })
    const [loading, setLoading] = useState(false)
    const [claiming, setClaiming] = useState(false)
    const [showConfirmClaim, setShowConfirmClaim] = useState(false)

    const fetchSummary = useCallback(() => {
        if (!user) return
        setLoading(true)
        referralService.getSummary(user.id)
            .then(setSummary)
            .catch(() => setSummary({ total: 0, qualified: 0, has_claimed: false }))
            .finally(() => setLoading(false))
    }, [user])

    useEffect(() => {
        if (!isOpen || !user) return
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            fetchSummary()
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
    }, [isOpen, user, fetchSummary])

    useEffect(() => {
        if (!isIOS() || !user) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible' || !isOpen) return
            referralService.getSummary(user.id)
                .then(setSummary)
                .catch(() => {})
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [isOpen, user])

    if (!user || !profile) return null

    const refCode = profile.ref_code ?? undefined
    const baseUrl = window.location.origin || 'https://controla-t.vercel.app'
    const shareUrl = `${baseUrl}/register?ref=${encodeURIComponent(refCode || '')}`

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl)
            toast.success('Enlace de invitación copiado')
        } catch {
            toast.error('No se pudo copiar el enlace')
        }
    }

    const handleShare = async () => {
        try {
            if ((navigator as any).share) {
                await (navigator as any).share({
                    title: 'ControlaT',
                    text: 'Te invito a probar ControlaT para tomar el control de tu dinero.',
                    url: shareUrl,
                })
            } else {
                await handleCopy()
            }
        } catch {
            // usuario canceló el share; no mostrar error
        }
    }

    const currentMonthsAwarded = summary.qualified >= 5 ? 6 : summary.qualified >= 3 ? 3 : 1

    const executeClaim = async () => {
        if (!user || claiming || summary.has_claimed || isControlaTodo) return
        setClaiming(true)
        setShowConfirmClaim(false)
        try {
            const result: ClaimReferralRewardResult = await referralService.claimReferralReward(user.id)
            if (result.months_added > 0) {
                toast.success(
                    result.message ||
                        `Has reclamado ${result.months_added} mes${result.months_added === 1 ? '' : 'es'} Pro. ¡Gracias por invitar!`
                )
                fetchSummary()
            } else {
                toast(result.message || 'No tienes premios pendientes por reclamar.', { icon: 'ℹ️' })
            }
        } catch (err: any) {
            toast.error(err?.message || 'Error al reclamar el premio')
        } finally {
            setClaiming(false)
        }
    }

    const handleClaimReward = () => {
        if (summary.qualified < 5) {
            setShowConfirmClaim(true)
        } else {
            executeClaim()
        }
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Invita y Gana Meses Pro"
        >
            <div className="space-y-4">
                {isControlaTodo ? (
                    <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-2xl text-center space-y-2">
                        <Crown className="w-8 h-8 text-amber-400 mx-auto" />
                        <h4 className="font-bold text-sm text-purple-900 dark:text-purple-200">
                            Cuentas con Plan ControlaTodo 👑
                        </h4>
                        <p className="text-xs text-purple-700 dark:text-purple-300 leading-relaxed">
                            Tu cuenta ya posee el nivel máximo con todas las herramientas ilimitadas, cuentas en pareja y WhatsApp IA. El programa de recompensas de referidos aplica únicamente para cuentas Básicas y Pro.
                        </p>
                    </div>
                ) : summary.has_claimed ? (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-2">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                        <h4 className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
                            ¡Premio Reclamado con Éxito! ✓
                        </h4>
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
                            Ya has canjeado tu recompensa única de referidos para esta cuenta. ¡Muchas gracias por recomendar ControlaT a tus amigos!
                        </p>
                    </div>
                ) : (
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                        Comparte tu enlace. Cuando tus amigos creen su cuenta y empiecen a usar ControlaT, ganarás meses de <strong>Plan Pro</strong> gratis.
                    </p>
                )}

                {!isControlaTodo && (
                    <>
                        <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl p-3 border border-amber-200 dark:border-amber-800">
                            <div className="flex items-center justify-between mb-2">
                                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200 uppercase tracking-wider">Tabla de Premios</p>
                                <span className="text-[10px] font-bold bg-amber-200/80 dark:bg-amber-800/60 text-amber-800 dark:text-amber-200 px-2 py-0.5 rounded-full">
                                    Canje Único
                                </span>
                            </div>
                            <ul className="text-sm text-amber-900 dark:text-amber-100 space-y-1">
                                <li><strong>1</strong> referido calificado → <strong>+1 mes</strong> Pro</li>
                                <li><strong>3</strong> referidos calificados → <strong>+3 meses</strong> Pro</li>
                                <li><strong>5</strong> referidos calificados → <strong>+6 meses</strong> Pro</li>
                                <li className="pt-1 border-t border-amber-200 dark:border-amber-700 mt-2 text-xs">
                                    Tu amigo también gana <strong>1 mes Pro</strong> cuando valide su cuenta.
                                </li>
                            </ul>
                        </div>

                        <div className="bg-gray-50 dark:bg-slate-800 rounded-xl p-3 border border-gray-100 dark:border-slate-700">
                            <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Tu código</p>
                            <p className="font-mono text-lg font-bold text-gray-900 dark:text-white">
                                {refCode || '—'}
                            </p>
                            <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400 break-all">
                                {shareUrl}
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                            <Button className="flex-1" onClick={handleCopy}>
                                Copiar enlace
                            </Button>
                            <Button className="flex-1" variant="outline" onClick={handleShare}>
                                Compartir
                            </Button>
                        </div>

                        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-3 text-xs text-blue-800 dark:text-blue-200 border border-blue-100 dark:border-blue-800 space-y-1">
                            {loading ? (
                                <p>Cargando tu progreso…</p>
                            ) : (
                                <>
                                    <p>
                                        <strong>{summary.qualified}</strong> referido{summary.qualified === 1 ? '' : 's'} calificado{summary.qualified === 1 ? '' : 's'}.
                                    </p>
                                    <p>
                                        Total invitados registrados: <strong>{summary.total}</strong>
                                    </p>
                                </>
                            )}
                        </div>

                        {/* Advertencia visual destacada en color ámbar para canje único temprano */}
                        {summary.qualified >= 1 && summary.qualified < 5 && !summary.has_claimed && (
                            <div className="bg-amber-500/10 border border-amber-500/30 dark:border-amber-500/40 rounded-xl p-3.5 text-xs space-y-1.5">
                                <div className="flex items-center gap-2 font-bold text-amber-700 dark:text-amber-400">
                                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                    <span>⚠️ Aviso: Beneficio de Canje Único</span>
                                </div>
                                <p className="text-[12px] leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                                    Tienes <strong>{summary.qualified}</strong> amigo{summary.qualified > 1 ? 's' : ''} calificado{summary.qualified > 1 ? 's' : ''} (<strong>+{currentMonthsAwarded} {currentMonthsAwarded === 1 ? 'mes' : 'meses'} Pro</strong>). Si canjeas ahora, <strong>se cerrará tu beneficio de referidos para siempre</strong> y no podrás reclamar los meses adicionales. ¡Te sugerimos llegar a los <strong>5 amigos</strong> para llevarte el paquete completo de <strong>6 meses Pro</strong>!
                                </p>
                            </div>
                        )}

                        {/* Modal/Caja de confirmación preventiva antes de quemar el canje */}
                        {showConfirmClaim ? (
                            <div className="bg-amber-500/10 border-2 border-amber-500/50 rounded-xl p-4 text-xs space-y-3">
                                <div className="flex items-start gap-2.5">
                                    <AlertTriangle className="w-5 h-5 shrink-0 text-amber-500 mt-0.5" />
                                    <div>
                                        <h4 className="font-bold text-sm text-gray-900 dark:text-white">¿Seguro que deseas canjear ahora?</h4>
                                        <p className="text-[12px] text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
                                            Tienes <strong>{summary.qualified} de 5</strong> amigos calificados (+{currentMonthsAwarded} {currentMonthsAwarded === 1 ? 'mes' : 'meses'} Pro).
                                            <br />
                                            Este premio es de <strong>ÚNICA VEZ</strong> por cuenta. Si lo canjeas hoy, <strong>no podrás reclamar los meses restantes</strong> aunque invites a más personas después.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-2 pt-1">
                                    <Button
                                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                                        onClick={() => setShowConfirmClaim(false)}
                                    >
                                        Seguir invitando (Recomendado)
                                    </Button>
                                    <Button
                                        variant="outline"
                                        className="text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-700 text-xs"
                                        onClick={executeClaim}
                                        disabled={claiming}
                                    >
                                        Canjear de todas formas
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <Button
                                className="w-full"
                                onClick={handleClaimReward}
                                disabled={claiming || summary.qualified === 0 || summary.has_claimed}
                            >
                                {claiming 
                                    ? 'Reclamando…' 
                                    : summary.has_claimed 
                                        ? 'Premio ya reclamado (1 vez por cuenta)' 
                                        : summary.qualified > 0 
                                            ? `Reclamar premio (${summary.qualified} referido${summary.qualified > 1 ? 's' : ''})` 
                                            : 'Reclamar premio'}
                            </Button>
                        )}

                        <div className="text-[11px] text-gray-500 dark:text-gray-400 space-y-1">
                            <p>• <strong>Límite:</strong> Este premio se puede reclamar una sola vez por cuenta con los referidos acumulados.</p>
                            <p>• Solo cuentan personas reales que registren movimientos en la app.</p>
                            <p>• ControlaT se reserva el derecho de anular registros fraudulentos.</p>
                        </div>
                    </>
                )}
            </div>
        </Modal>
    )
}


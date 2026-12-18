import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Mail, ArrowLeft, CheckCircle, AlertTriangle, Timer } from 'lucide-react'
import { securityLogger } from '../../services/securityLogger'
import { cn } from '@/lib/utils'

interface ForgotPasswordProps {
    variant?: 'default' | 'next'
}

export default function ForgotPassword({ variant = 'default' }: ForgotPasswordProps) {
    const isNext = variant === 'next'
    const location = useLocation()
    const [email, setEmail] = useState('')
    const [loading, setLoading] = useState(false)
    const [sent, setSent] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [retryTimer, setRetryTimer] = useState(0)

    useEffect(() => {
        if (retryTimer > 0) {
            const timer = setTimeout(() => setRetryTimer(retryTimer - 1), 1000)
            return () => clearTimeout(timer)
        }
    }, [retryTimer])

    const handleReset = async (e?: React.FormEvent) => {
        if (e) e.preventDefault()
        if (retryTimer > 0) return

        setLoading(true)
        setError(null)

        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/update-password`,
            })

            if (error) throw error

            // OWASP A09: Log password reset request
            securityLogger.logPasswordResetRequest(email)

            setSent(true)
            setRetryTimer(60) // Start 60s cooldown
        } catch (err: any) {
            console.error(err)
            const msg = err.message?.toLowerCase() || ''

            if (msg.includes('rate limit') || msg.includes('security purposes') || msg.includes('too many requests')) {
                setError('⏳ Por seguridad, espera 60 segundos antes de volver a intentarlo.')
                setRetryTimer(60)
            } else {
                setError('Error al enviar. Verifica que el correo sea correcto.')
            }
            setSent(false) // Stay on form if error
        } finally {
            setLoading(false)
        }
    }

    const loginTo = { pathname: '/login' as const, search: location.search }

    if (sent) {
        return (
            <div
                className={cn(
                    'min-h-screen bg-gray-50 flex flex-col justify-center items-center p-4',
                    isNext && 'min-h-[100dvh] dark:bg-slate-950',
                )}
            >
                <div
                    className={cn(
                        'max-w-md w-full rounded-3xl p-8 text-center space-y-6 animate-in fade-in zoom-in duration-500',
                        isNext
                            ? 'bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]'
                            : 'bg-white shadow-xl',
                    )}
                >
                    <div
                        className={cn(
                            'w-16 h-16 rounded-full flex items-center justify-center mx-auto',
                            isNext ? 'bg-green-100 dark:bg-green-950/50 text-green-600 dark:text-green-400' : 'bg-green-100 text-green-600',
                        )}
                    >
                        <CheckCircle size={32} />
                    </div>
                    <h2 className={cn('text-2xl font-bold', isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900')}>
                        ¡Correo enviado!
                    </h2>
                    <p className={cn('mb-6', isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500')}>
                        Hemos enviado un enlace de recuperación a <strong>{email}</strong>.
                        Revisa tu bandeja de entrada principal para continuar.
                    </p>

                    <div
                        className={cn(
                            'rounded-xl p-4 mb-4 text-left flex items-start gap-3',
                            isNext
                                ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50'
                                : 'bg-amber-50 border border-amber-200',
                        )}
                    >
                        <AlertTriangle
                            className={cn(
                                'h-5 w-5 flex-shrink-0 mt-0.5',
                                isNext ? 'text-amber-600 dark:text-amber-500' : 'text-amber-600',
                            )}
                        />
                        <div>
                            <h3
                                className={cn(
                                    'text-sm font-semibold',
                                    isNext ? 'text-amber-900 dark:text-amber-200' : 'text-amber-800',
                                )}
                            >
                                Importante: Revisa tu carpeta de Spam
                            </h3>
                            <p className={cn('mt-1 text-sm', isNext ? 'text-amber-800 dark:text-amber-300/90' : 'text-amber-700')}>
                                Es muy probable que el correo llegue a tu bandeja de <strong>Correo no deseado (Spam)</strong> o Promociones. Por favor búscalo ahí si no lo ves de inmediato.
                            </p>
                        </div>
                    </div>

                    <div className="pt-4 space-y-3">
                        <Link to={loginTo}>
                            <Button
                                className={cn('w-full', isNext && 'rounded-xl border-gray-200 dark:border-white/10 dark:text-gray-200')}
                                variant="outline"
                            >
                                Volver a Iniciar Sesión
                            </Button>
                        </Link>

                        <button
                            type="button"
                            onClick={() => handleReset()}
                            disabled={retryTimer > 0 || loading}
                            className={cn(
                                'text-sm flex items-center justify-center gap-2 mx-auto transition-colors',
                                retryTimer > 0 || loading
                                    ? 'text-gray-400 cursor-not-allowed'
                                    : isNext
                                      ? 'text-primary-600 hover:text-primary-500 dark:text-primary-400 font-medium'
                                      : 'text-blue-600 hover:text-blue-700 font-medium',
                            )}
                        >
                            {retryTimer > 0 ? (
                                <>
                                    <Timer size={14} /> Reenviar en {retryTimer}s
                                </>
                            ) : (
                                '¿No llegó? Reenviar correo'
                            )}
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div
            className={cn(
                'min-h-screen bg-emerald-900 flex items-center justify-center p-4 relative overflow-hidden',
                isNext && 'min-h-[100dvh] dark:bg-slate-950',
            )}
        >
            {/* Background Decorative Blobs - 'Sunlit Forest' experience */}
            {!isNext && (
                <>
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 via-emerald-900 to-[#010805]" />
                    <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[70%] bg-white/10 rounded-full blur-[120px] animate-pulse-slow" />
                    <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[60%] bg-emerald-400/20 rounded-full blur-[100px] animate-pulse-slow delay-700" />
                </>
            )}

            <div
                className={cn(
                    'max-w-md w-full rounded-3xl p-8 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 relative z-10',
                    isNext
                        ? 'bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]'
                        : 'bg-white/95 backdrop-blur-xl shadow-2xl shadow-emerald-900/40 border border-white/20',
                )}
            >
                <div className="space-y-2">
                    <Link
                        to={loginTo}
                        className={cn(
                            'text-sm flex items-center gap-2 transition-colors',
                            isNext
                                ? 'text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400'
                                : 'text-emerald-600 hover:text-emerald-500 font-medium',
                        )}
                    >
                        <ArrowLeft size={16} /> Volver
                    </Link>
                    <h2
                        className={cn(
                            'text-3xl font-bold tracking-tight',
                            isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900',
                        )}
                    >
                        Recuperar Contraseña
                    </h2>
                    <p className={isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}>
                        Ingresa tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña.
                    </p>
                </div>

                <form onSubmit={handleReset} className="space-y-6">
                    <div className="space-y-1">
                        <label
                            className={cn(
                                'text-sm font-medium ml-1',
                                isNext ? 'text-gray-700 dark:text-gray-300' : 'text-gray-700',
                            )}
                        >
                            Correo Electrónico
                        </label>
                        <div className="relative">
                            <Input
                                type="email"
                                placeholder="tu@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className={cn(
                                    'pl-10 h-12 rounded-xl bg-slate-50 dark:bg-slate-100 border-slate-200 dark:border-slate-300 shadow-sm hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-colors text-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500',
                                )}
                            />
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                <Mail size={18} />
                            </div>
                        </div>
                    </div>

                    {error && (
                        <div
                            className={cn(
                                'p-3 rounded-xl text-sm font-medium border flex items-start gap-2',
                                isNext
                                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/50'
                                    : 'bg-amber-50 text-amber-900 border-amber-100',
                            )}
                        >
                            <AlertTriangle
                                size={18}
                                className={cn('shrink-0 mt-0.5', isNext ? 'text-amber-600 dark:text-amber-500' : 'text-amber-600')}
                            />
                            <span>{error}</span>
                        </div>
                    )}

                    <Button
                        type="submit"
                        className={cn(
                            'w-full h-12 text-base transition-all duration-300 active:scale-[0.98]',
                            isNext
                                ? 'rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25'
                                : 'rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-0 shadow-xl shadow-emerald-600/30 text-white',
                        )}
                        isLoading={loading}
                        disabled={retryTimer > 0}
                    >
                        {retryTimer > 0 ? `Espera ${retryTimer}s...` : 'Enviar enlace de recuperación'}
                    </Button>
                </form>
            </div>
        </div>
    )
}

import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { useAuth } from '../../context/AuthContext'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Eye, EyeOff } from 'lucide-react'
import { securityLogger } from '../../services/securityLogger'
import { analyticsService } from '../../services/analytics'
import { ANALYTICS_EVENTS } from '../../constants/analyticsEvents'
import { cn } from '@/lib/utils'

interface LoginProps {
    variant?: 'default' | 'next'
}

export default function Login({ variant = 'default' }: LoginProps) {
    const isNext = variant === 'next'
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const { session } = useAuth() // Get user from context
    const navigate = useNavigate()
    const location = useLocation()
    const [searchParams] = useSearchParams()
    const rawRedirect = searchParams.get('redirect') || '/vista-general'
    const redirectTo = (rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes('\\')) ? rawRedirect : '/vista-general'
    const openPayment = searchParams.get('openPayment') === 'true'

    // Listen for OAuth error redirect query params
    useEffect(() => {
        const errorDesc = searchParams.get('error_description') || searchParams.get('error')
        if (errorDesc) {
            setError(decodeURIComponent(errorDesc))
        }
    }, [searchParams])

    // Redirect if already authenticated
    useEffect(() => {
        if (session) {
            if (openPayment) {
                const pendingPayment = sessionStorage.getItem('controlat_pending_payment')
                if (pendingPayment) {
                    sessionStorage.removeItem('controlat_pending_payment')
                    window.open(pendingPayment, '_blank')
                }
            }
            navigate(redirectTo)
        }
    }, [session, navigate, redirectTo, openPayment])



    const handleGoogleLogin = async () => {
        setLoading(true)
        setError(null)
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`,
                queryParams: {
                    prompt: 'select_account',
                },
            },
        })
        if (error) {
            setError(error.message)
            setLoading(false)
        }
    }

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        const { error, data } = await supabase.auth.signInWithPassword({
            email,
            password,
        })

        if (error) {
            // OWASP A09: Log failed login
            securityLogger.logLoginFailure(email, error.message)
            setError(error.message)
            setLoading(false)
        } else {
            if (data.user) {
                securityLogger.logLoginSuccess(data.user.id)
                analyticsService.trackEvent(ANALYTICS_EVENTS.LOGIN, { method: 'email' })
            }

            // Replay any pending widget/shortcut action saved before redirect to login
            const pendingAction = localStorage.getItem('controlat_pending_action')
            if (pendingAction) {
                localStorage.removeItem('controlat_pending_action')
                // Small delay so AppLayout mounts and listens for the event
                setTimeout(() => {
                    const actionMap: Record<string, object> = {
                        add_expense: { defaultType: 'expense' },
                        add_income: { defaultType: 'income' },
                        voice_expense: { defaultType: 'expense', autoVoice: true },
                        smart_paste: { defaultType: 'expense', autoMagicPaste: true },
                    }
                    const detail = actionMap[pendingAction]
                    if (detail) {
                        window.dispatchEvent(new CustomEvent('open-transaction-modal', { detail }))
                    }
                }, 1200)
            }

            // Open pending payment link if redirected from pricing page
            if (openPayment) {
                const pendingPayment = sessionStorage.getItem('controlat_pending_payment')
                if (pendingPayment) {
                    sessionStorage.removeItem('controlat_pending_payment')
                    setTimeout(() => window.open(pendingPayment, '_blank'), 500)
                }
            }

            navigate(redirectTo)

        }
    }

    return (
        <div
            className={cn(
                'flex min-h-screen bg-white relative overflow-hidden',
                isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
            )}
        >
            {/* Background Decorative Blobs - For 'Alive' feel */}
            {!isNext && (
                <>
                    <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/5 rounded-full blur-[120px] animate-pulse-slow" />
                    <div className="absolute bottom-[-10%] right-[30%] w-[30%] h-[30%] bg-emerald-500/10 rounded-full blur-[100px] animate-pulse-slow" />
                </>
            )}

            {/* Left: form */}
            <div
                className={cn(
                    'flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24 bg-white lg:border-r lg:border-emerald-100 lg:border-l-4 lg:border-l-emerald-500 z-10 w-full lg:w-1/2 max-w-[600px]',
                    isNext &&
                        'max-w-none w-full !lg:w-full lg:border-0 lg:px-6 bg-transparent py-8 xl:px-8',
                )}
            >
                <div className={cn('mx-auto w-full max-w-sm lg:w-96 animate-fade-in-up', isNext && 'max-w-md')}>
                    <div
                        className={cn(
                            'p-8 sm:p-10 transition-all duration-500 hover:shadow-2xl hover:shadow-emerald-500/5',
                            isNext
                                ? 'rounded-3xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]'
                                : 'rounded-3xl bg-white/80 backdrop-blur-xl shadow-2xl shadow-emerald-900/10 border border-emerald-100/60',
                        )}
                    >
                    <div className="mb-8">
                        <Link
                            to="/"
                            className={cn(
                                'inline-flex items-center text-sm mb-6 transition-colors',
                                isNext
                                    ? 'text-gray-500 dark:text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400'
                                    : 'text-slate-500 hover:text-slate-800',
                            )}
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            Volver al inicio
                        </Link>
                        <div className="flex items-center gap-3.5 mb-6">
                            <div className="w-12 h-12 rounded-2xl bg-[#0f172a]/90 dark:bg-black/80 backdrop-blur-md border border-white/15 dark:border-white/10 shadow-lg shadow-black/25 flex items-center justify-center p-2 transition-transform hover:scale-105">
                                <img
                                    src="/logo-transparent.png"
                                    alt="ControlaT Logo"
                                    className="w-full h-full object-contain"
                                />
                            </div>
                            <h2 className={cn('text-3xl font-bold tracking-tight font-outfit', isNext ? 'text-gray-900 dark:text-white' : 'text-slate-900')}>
                                Controla<span className="text-emerald-500 font-black">T</span>
                            </h2>
                        </div>
                        <h2
                            className={cn(
                                'text-3xl sm:text-4xl font-extrabold tracking-tight mb-2',
                                isNext ? 'text-gray-900 dark:text-white' : 'text-slate-900',
                            )}
                        >
                            Bienvenido de nuevo
                        </h2>
                        <p className={cn('text-base', isNext ? 'text-gray-500 dark:text-gray-400' : 'text-slate-500')}>
                            Ingresa tus datos para acceder a tu panel.
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-5">
                        <Input
                            label="Email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            placeholder="tu@email.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="h-12 rounded-xl bg-slate-50 dark:bg-slate-100 border-slate-200 dark:border-slate-300 shadow-sm hover:border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-colors text-slate-900 dark:text-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />

                        <div className="space-y-1 relative">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-medium text-slate-700">Contraseña</label>
                                <Link
                                    to={{ pathname: '/forgot-password', search: location.search }}
                                    className={cn(
                                        'text-sm font-medium',
                                        isNext ? 'text-emerald-600 hover:text-emerald-500 dark:text-emerald-400' : 'text-emerald-600 hover:text-emerald-500',
                                    )}
                                >
                                    ¿Olvidaste tu contraseña?
                                </Link>
                            </div>
                            <div className="relative">
                                <Input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    className="pr-10 h-12 rounded-xl bg-slate-50 dark:bg-slate-100 border-slate-200 dark:border-slate-300 shadow-sm hover:border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-colors text-slate-900 dark:text-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div
                                className={cn(
                                    'p-3 rounded-lg text-sm font-medium',
                                    isNext
                                        ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                        : 'bg-red-50 text-red-600',
                                )}
                            >
                                {error}
                            </div>
                        )}

                        <Button
                            type="submit"
                            className={cn(
                                'w-full h-12 text-base rounded-xl transition-all duration-300 active:scale-[0.98]',
                                !isNext ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-0 shadow-lg shadow-emerald-600/30' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25',
                            )}
                            isLoading={loading}
                        >
                            Iniciar sesión
                        </Button>
                    </form>

                    <div className="relative my-6">
                        <div className="absolute inset-0 flex items-center">
                            <div className={cn("w-full border-t", isNext ? "border-gray-200 dark:border-white/10" : "border-slate-200")} />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className={cn("px-2 font-semibold tracking-wider", isNext ? "bg-white dark:bg-slate-900 text-gray-400" : "bg-white text-slate-400")}>
                                O continúa con
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={loading}
                        className={cn(
                            "w-full h-12 flex items-center justify-center gap-3 rounded-xl border transition-all duration-300 font-bold text-sm shadow-sm active:scale-[0.98]",
                            isNext
                                ? "bg-white dark:bg-slate-800 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-700/50"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                        )}
                    >
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        Continuar con Google
                    </button>

                    <div
                        className={cn(
                            'mt-8 pt-8 border-t',
                            isNext ? 'border-gray-100 dark:border-white/10' : 'border-emerald-100/80',
                        )}
                    >
                        <p className={cn('text-center text-sm', isNext ? 'text-gray-500 dark:text-gray-400' : 'text-slate-500')}>
                            ¿No tienes una cuenta?{' '}
                            <Link
                                to={{ pathname: '/register', search: location.search }}
                                className={cn(
                                    'font-semibold',
                                    isNext ? 'text-emerald-600 hover:text-emerald-500 dark:text-emerald-400' : 'text-emerald-600 hover:text-emerald-500',
                                )}
                            >
                                Regístrate gratis
                            </Link>
                        </p>
                    </div>
                    </div>
                </div>
            </div>

            {/* Right: hero - Diseño 'Bosque Iluminado' (Sunlit Forest) */}
            {!isNext && (
            <div className="hidden lg:block relative flex-1 bg-emerald-900 overflow-hidden">
                {/* Fondo base: Esmeralda vivo con luz cenital */}
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 via-emerald-900 to-[#010805]" />
                
                {/* Luces de Claridad (Auras Blancas y Esmeralda) */}
                <div className="absolute top-[-10%] left-[-10%] w-[700px] h-[700px] bg-white/10 rounded-full blur-[120px] animate-pulse-slow" />
                <div className="absolute top-1/4 right-[10%] w-[500px] h-[500px] bg-emerald-400/20 rounded-full blur-[100px] animate-pulse-slow delay-700" />
                <div className="absolute bottom-[-10%] left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-emerald-500/10 rounded-full blur-[140px]" />

                {/* Imagen de la planta - Opacidad refinada para profundidad */}
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=2071&auto=format&fit=crop')] bg-cover bg-center opacity-[0.45] transform scale-105" />
                
                {/* Degradado Progresivo para Contraste (Vignette) */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" aria-hidden />
                <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-transparent opacity-40" aria-hidden />

                <div className="relative z-10 h-full flex flex-col justify-end p-16 pb-24 animate-fade-in-up delay-200">
                    <div className="max-w-lg space-y-6">
                        <h1 className="text-4xl xl:text-5xl font-bold leading-[1.1] tracking-tight text-white drop-shadow-2xl">
                            Controla tus finanzas <br />
                            <span className="bg-gradient-to-r from-emerald-300 to-white bg-clip-text text-transparent drop-shadow-xl">con elegancia.</span>
                        </h1>
                        <p className="text-lg xl:text-xl text-emerald-100/80 font-light leading-relaxed max-w-md">
                            Gestiona ingresos, categoriza gastos y visualiza tu crecimiento financiero con una interfaz diseñada para ti.
                        </p>
                    </div>
                </div>
            </div>
            )}
        </div>
    )
}

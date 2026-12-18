import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Mail, Eye, EyeOff, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'
import { isDisposableEmail } from '../../utils/security'
import { consentService } from '../../services/consents'
import { referralService } from '../../services/referrals'
import { cn } from '@/lib/utils'
import { logger } from '../../utils/logger'

interface RegisterProps {
    variant?: 'default' | 'next'
}

export default function Register({ variant = 'default' }: RegisterProps) {
    const isNext = variant === 'next'
    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [showConfirmation, setShowConfirmation] = useState(false)

    // Legal consents
    const [acceptTerms, setAcceptTerms] = useState(false)
    const [acceptPrivacy, setAcceptPrivacy] = useState(false)

    const navigate = useNavigate()
    const location = useLocation()
    const [searchParams] = useSearchParams()
    const rawRedirect = searchParams.get('redirect') || '/vista-general'
    const redirectTo = (rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes('\\')) ? rawRedirect : '/vista-general'
    const openPayment = searchParams.get('openPayment') === 'true'
    const refCode = searchParams.get('ref')

    useEffect(() => {
        const raw = searchParams.get('email')
        if (!raw) return
        try {
            setEmail(decodeURIComponent(raw))
        } catch {
            setEmail(raw)
        }
    }, [searchParams])

    useEffect(() => {
        if (refCode?.trim()) {
            try {
                localStorage.setItem('pending_ref_code', refCode.trim().toLowerCase())
            } catch {
                // Ignorar si el almacenamiento está restringido
            }
        }
    }, [refCode])

    // Helper para reintentar operación en caso de error 504/502/Network
    const signUpWithRetry = async (payload: any, retries = 3, delay = 2000): Promise<any> => {
        try {
            return await supabase.auth.signUp(payload)
        } catch (err: any) {
            // Reintentar si es error de servidor (5xx) o error de red
            if ((err?.status === 504 || err?.status === 502 || err?.status === 503 || err?.message === 'Failed to fetch') && retries > 0) {
                // Esperar delay
                await new Promise(resolve => setTimeout(resolve, delay))
                // Reintentar con backoff
                return signUpWithRetry(payload, retries - 1, delay * 1.5)
            }
            throw err
        }
    }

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

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        try {
            // Validate legal consents
            if (!acceptTerms || !acceptPrivacy) {
                setError('Debes aceptar los Términos y Condiciones y la Política de Privacidad para continuar.')
                setLoading(false)
                return
            }

            if (isDisposableEmail(email)) {
                throw new Error('Por seguridad, no permitimos correos temporales. Usa tu email personal.')
            }

            // Usar el helper con retry
            const { error, data } = await signUpWithRetry({
                email,
                password,
                options: {
                    emailRedirectTo: `${window.location.origin}/auth/callback?next=/bienvenida`,
                    data: {
                        full_name: fullName
                    }
                }
            })

            if (error) throw error

            // Si el registro fue exitoso y requiere confirmación, Supabase devuelve user e identidad pero session null (generalmente)
            // O podemos chequear si el usuario ya está confirmado.
            if (data.user && data.user.identities && data.user.identities.length === 0) {
                toast.error('Este correo ya está registrado.')
                return
            }

            // Log consent - CRITICAL for compliance
            // Note: This may fail if email confirmation is enabled (no active session yet)
            // We catch the error and continue with registration anyway
            if (data.user) {
                const effectiveRefCode = refCode?.trim() || (() => {
                    try { return localStorage.getItem('pending_ref_code') } catch { return null }
                })()
                if (effectiveRefCode) {
                    try { localStorage.setItem('pending_ref_code', effectiveRefCode) } catch {}
                    if (data.session) {
                        referralService.registerReferral(effectiveRefCode, data.user.id).then(() => {
                            try { localStorage.removeItem('pending_ref_code') } catch {}
                        }).catch((err) => logger.warn('Referral registration failed:', err))
                    }
                }
                try {
                    await consentService.logConsent({
                        userId: data.user.id,
                        termsAccepted: acceptTerms,
                        privacyAccepted: acceptPrivacy,
                        cookiesAccepted: false, // Will be set by cookie banner
                        marketingAccepted: false
                    })
                    logger.log('✅ Consent logged for user:', data.user.id)
                } catch (consentError) {
                    // If consent logging fails (e.g., RLS policy blocks unauthenticated user),
                    // we log the error but don't fail the registration.
                    // The consent will be logged on first login instead.
                    logger.warn('⚠️ Could not log consent during registration (will be logged on first login):', consentError)
                }
            }

            // Mostrar estado de "Revisa tu correo" en lugar de redirigir
            // Save redirect info so post-email-confirmation login can pick it up
            if (openPayment) {
                sessionStorage.setItem('controlat_post_register_redirect', redirectTo)
                sessionStorage.setItem('controlat_post_register_open_payment', 'true')
            }
            setShowConfirmation(true)
            toast.success('¡Cuenta creada con éxito!')
            // signup: trigger en auth.users → analytics_events (evita depender de sesión / email confirm)

        } catch (err: any) {
            console.error('Registration Error:', err)

            // Detección específica de errores
            let errorMessage = err?.message || (typeof err === 'string' ? err : null);

            // Manejo de Timeout (504)
            if (err?.status === 504 || err?.status === 502) {
                errorMessage = 'El servidor tardó demasiado en responder (Timeout). Es posible que la base de datos se esté "despertando" tras inactividad. Por favor, espera 10 segundos e intenta nuevamente.';
            }
            // Manejo de Rate Limit (429)
            else if (err?.status === 429) {
                errorMessage = 'Demasiados intentos. Por favor espera un minuto antes de intentar registrarte de nuevo.';
            }
            // Fallback para objetos vacíos o extraños
            else if (!errorMessage || errorMessage === '{}') {
                errorMessage = 'Error desconocido de conexión. Verifique su internet e intente nuevamente.';
            }

            setError(errorMessage);
        } finally {
            setLoading(false)
        }
    }

    if (showConfirmation) {
        return (
            <div
                className={cn(
                    'min-h-screen flex items-center justify-center p-4',
                    isNext ? 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950' : 'bg-gray-50',
                )}
            >
                <div
                    className={cn(
                        'rounded-2xl shadow-xl max-w-md w-full p-8 text-center',
                        isNext
                            ? 'rounded-3xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]'
                            : 'bg-white',
                    )}
                >
                    <div
                        className={cn(
                            'mx-auto h-16 w-16 rounded-full flex items-center justify-center mb-6',
                            isNext ? 'bg-emerald-100 dark:bg-emerald-950/50' : 'bg-emerald-100',
                        )}
                    >
                        <Mail className={cn('h-8 w-8', isNext ? 'text-emerald-600 dark:text-emerald-400' : 'text-emerald-600')} />
                    </div>
                    <h2 className={cn('text-2xl font-bold mb-2', isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900')}>
                        Revisa tu correo
                    </h2>
                    <div translate="no" className="notranslate">
                        <p className={cn('mb-6', isNext ? 'text-gray-600 dark:text-gray-400' : 'text-gray-600')}>
                            Hemos enviado un enlace de confirmación a <strong>{email}</strong>.
                            Por favor, haz clic en el enlace para activar tu cuenta.
                        </p>

                        <div
                            className={cn(
                                'rounded-xl p-4 mb-8 text-left flex items-start gap-3',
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
                                    Es muy probable que el correo de activación llegue a tu bandeja de <strong>Correo no deseado (Spam)</strong> o Promociones. Si no lo ves en tu bandeja principal, por favor búscalo ahí.
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-4">

                        <Button
                            variant="ghost"
                            className={cn(
                                'w-full',
                                isNext && 'rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5',
                            )}
                            onClick={() => navigate(openPayment ? `/login?redirect=${encodeURIComponent(redirectTo)}&openPayment=true` : '/login')}
                        >
                            Volver al inicio de sesión
                        </Button>
                    </div>
                </div>
            </div>
        )
    }

    const linkLegalClass = isNext
        ? 'text-emerald-600 hover:underline font-medium dark:text-emerald-400'
        : 'text-emerald-600 hover:underline font-medium'

    return (
        <div
            className={cn(
                'min-h-screen bg-white flex relative overflow-hidden',
                isNext && 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950',
            )}
        >
            {/* Background Decorative Blobs - For 'Alive' feel */}
            {!isNext && (
                <>
                    <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-500/5 rounded-full blur-[120px] animate-pulse-slow" />
                    <div className="absolute bottom-[-10%] left-[30%] w-[30%] h-[30%] bg-emerald-500/10 rounded-full blur-[100px] animate-pulse-slow" />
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
                            Crea tu cuenta
                        </h2>
                        <p className={cn('text-base', isNext ? 'text-gray-500 dark:text-gray-400' : 'text-slate-500')}>
                            Empieza a tomar el control de tu dinero hoy.
                        </p>
                    </div>

                    <form onSubmit={handleRegister} className="space-y-5">
                        <Input
                            label="Nombre Completo"
                            type="text"
                            name="fullName"
                            autoComplete="name"
                            placeholder="Tu Nombre"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            required
                            className="h-12 rounded-xl bg-slate-50 dark:bg-slate-100 border-slate-200 dark:border-slate-300 shadow-sm hover:border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-colors text-slate-900 dark:text-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />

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

                        <div className="relative">
                            <Input
                                label="Contraseña"
                                type={showPassword ? 'text' : 'password'}
                                name="password"
                                autoComplete="new-password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="pr-10 h-12 rounded-xl bg-slate-50 dark:bg-slate-100 border-slate-200 dark:border-slate-300 shadow-sm hover:border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-colors text-slate-900 dark:text-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute top-[35px] right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
                            >
                                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                        </div>

                        {/* Legal Consents - MANDATORY */}
                        <div
                            className={cn(
                                'space-y-3 p-4 rounded-xl border',
                                isNext
                                    ? 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-white/10'
                                    : 'bg-slate-50 dark:bg-slate-900 rounded-xl border-slate-200 dark:border-slate-700',
                            )}
                        >
                            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                                📋 Aceptación Obligatoria
                            </p>

                            {/* Terms Checkbox */}
                            <label className="flex items-start gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={acceptTerms}
                                    onChange={(e) => setAcceptTerms(e.target.checked)}
                                    className={cn(
                                        'mt-1 w-4 h-4 rounded focus:ring-2',
                                        isNext
                                            ? 'text-emerald-600 focus:ring-emerald-500'
                                            : 'text-emerald-600 focus:ring-emerald-500',
                                    )}
                                    required
                                />
                                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                                    He leído y acepto los{' '}
                                    <Link
                                        to="/legal/terminos-condiciones"
                                        target="_blank"
                                        className={linkLegalClass}
                                    >
                                        Términos y Condiciones
                                    </Link>
                                    {' '}y el{' '}
                                    <Link
                                        to="/legal/descargo-responsabilidad"
                                        target="_blank"
                                        className={linkLegalClass}
                                    >
                                        Descargo de Responsabilidad
                                    </Link>
                                    <span className="text-red-500 ml-1">*</span>
                                </span>
                            </label>

                            {/* Privacy Checkbox */}
                            <label className="flex items-start gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={acceptPrivacy}
                                    onChange={(e) => setAcceptPrivacy(e.target.checked)}
                                    className={cn(
                                        'mt-1 w-4 h-4 rounded focus:ring-2',
                                        isNext
                                            ? 'text-emerald-600 focus:ring-emerald-500'
                                            : 'text-emerald-600 focus:ring-emerald-500',
                                    )}
                                    required
                                />
                                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                                    He leído y acepto la{' '}
                                    <Link
                                        to="/legal/politica-privacidad"
                                        target="_blank"
                                        className={linkLegalClass}
                                    >
                                        Política de Privacidad
                                    </Link>
                                    {' '}y autorizo el{' '}
                                    <strong>tratamiento de mis datos personales</strong> según lo descrito
                                    <span className="text-red-500 ml-1">*</span>
                                </span>
                            </label>

                            <p className="text-xs text-zinc-500 italic pt-2">
                                * Campos obligatorios para crear tu cuenta
                            </p>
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
                                'w-full h-12 text-base transition-all duration-300 active:scale-[0.98]',
                                !isNext ? 'rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-0 shadow-lg shadow-emerald-600/30' : 'rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25',
                            )}
                            isLoading={loading}
                            disabled={!acceptTerms || !acceptPrivacy}
                        >
                            Crear Cuenta
                        </Button>
                    </form>

                    <div className="relative my-6">
                        <div className="absolute inset-0 flex items-center">
                            <div className={cn("w-full border-t", isNext ? "border-gray-200 dark:border-white/10" : "border-slate-200")} />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className={cn("px-2 font-semibold tracking-wider", isNext ? "bg-white dark:bg-slate-900 text-gray-400" : "bg-white text-slate-400")}>
                                O regístrate con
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
                            ¿Ya tienes una cuenta?{' '}
                            <Link
                                to={{ pathname: '/login', search: location.search }}
                                className={cn(
                                    'font-semibold',
                                    isNext ? 'text-emerald-600 hover:text-emerald-500 dark:text-emerald-400' : 'text-emerald-600 hover:text-emerald-500',
                                )}
                            >
                                Inicia sesión aquí
                            </Link>
                        </p>
                    </div>
                    </div>
                </div>
            </div>

            {/* Right Feature Showcase - Diseño 'Bosque Iluminado' */}
            {!isNext && (
            <div className="hidden lg:block relative flex-1 bg-emerald-900 overflow-hidden">
                {/* Fondo base: Esmeralda vivo con luz cenital */}
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 via-emerald-900 to-[#010805]" />
                
                {/* Luces de Claridad (Auras Blancas y Esmeralda) */}
                <div className="absolute top-[-10%] right-[-10%] w-[700px] h-[700px] bg-white/10 rounded-full blur-[120px] animate-pulse-slow" />
                <div className="absolute top-1/4 left-[10%] w-[500px] h-[500px] bg-emerald-400/20 rounded-full blur-[100px] animate-pulse-slow delay-700" />
                <div className="absolute bottom-[-10%] right-1/2 translate-x-1/2 w-[900px] h-[400px] bg-emerald-500/10 rounded-full blur-[140px]" />

                {/* Imagen de fondo - Opacidad refinada para profundidad */}
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=2026&auto=format&fit=crop')] bg-cover bg-center opacity-[0.45] transform scale-105" />
                
                {/* Degradado Progresivo para Contraste (Vignette) */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" aria-hidden />
                <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-transparent opacity-40" aria-hidden />

                <div className="relative z-10 h-full flex flex-col justify-between p-16 text-white text-opacity-90 animate-fade-in-up delay-200">
                    <div className="mt-auto mb-20 space-y-6 max-w-lg">
                        <h1 className="text-5xl font-bold leading-tight drop-shadow-2xl text-white">
                            Tu libertad financiera <br />
                            <span className="bg-gradient-to-r from-emerald-300 to-white bg-clip-text text-transparent">empieza aquí.</span>
                        </h1>
                        <p className="text-xl text-emerald-100/80 font-light">
                            Únete a miles de personas que están mejorando sus hábitos financieros con nuestra plataforma inteligente.
                        </p>
                    </div>
                </div>
            </div>
            )}
        </div>
    )
}

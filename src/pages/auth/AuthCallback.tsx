import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { referralService } from '../../services/referrals'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { cn } from '@/lib/utils'

interface AuthCallbackProps {
    variant?: 'default' | 'next'
}

export default function AuthCallback({ variant = 'default' }: AuthCallbackProps) {
    const isNext = variant === 'next'
    const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
    const [message, setMessage] = useState('Confirmando tu cuenta...')
    const navigate = useNavigate()
    const location = useLocation()

    useEffect(() => {
        const handleAuthCallback = async () => {
            try {
                const params = new URLSearchParams(window.location.search)
                const rawNext = params.get('next') || params.get('redirect') || '/vista-general'
                const nextPath = (rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.includes('\\')) ? rawNext : '/vista-general'

                const errorDesc = params.get('error_description') || params.get('error')
                if (errorDesc) {
                    const cleanError = decodeURIComponent(errorDesc)
                    setStatus('error')
                    setMessage(cleanError)
                    toast.error(cleanError)
                    setTimeout(() => {
                        navigate(`/login?error_description=${encodeURIComponent(cleanError)}`)
                    }, 2500)
                    return
                }

                const { data, error } = await supabase.auth.getSession()
                if (error) throw error

                if (data.session) {
                    setStatus('success')
                    setMessage('¡Cuenta confirmada con éxito!')
                    toast.success('¡Bienvenido a ControlaT!')

                    const user = data.session.user
                    if (user?.id) {
                        try {
                            const pendingRef = localStorage.getItem('pending_ref_code')
                            if (pendingRef) {
                                referralService.registerReferral(pendingRef, user.id)
                                    .then(() => {
                                        try { localStorage.removeItem('pending_ref_code') } catch {}
                                    })
                                    .catch(e => console.warn('Error al vincular referido OAuth:', e))
                            }
                        } catch {}
                    }
                    const isAppUser = user?.user_metadata?.registered_from === 'app'
                    const finalPath = isAppUser ? '/bienvenida?source=app' : nextPath

                    // Redirect after a short delay to show success state
                    setTimeout(() => {
                        navigate(finalPath)
                    }, 2000)
                } else {
                    // Check if there's a code in the URL (PKCE)
                    const code = params.get('code')

                    if (code) {
                        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
                        if (exchangeError) throw exchangeError

                        setStatus('success')
                        setMessage('¡Cuenta confirmada con éxito!')
                        toast.success('¡Bienvenido a ControlaT!')

                        const { data: exData } = await supabase.auth.getSession()
                        const exUser = exData.session?.user
                        if (exUser?.id) {
                            try {
                                const pendingRef = localStorage.getItem('pending_ref_code')
                                if (pendingRef) {
                                    referralService.registerReferral(pendingRef, exUser.id)
                                        .then(() => {
                                            try { localStorage.removeItem('pending_ref_code') } catch {}
                                        })
                                        .catch(e => console.warn('Error al vincular referido OAuth:', e))
                                }
                            } catch {}
                        }
                        const isAppUser = exUser?.user_metadata?.registered_from === 'app'
                        const finalPath = isAppUser ? '/bienvenida?source=app' : nextPath

                        setTimeout(() => {
                            navigate(finalPath)
                        }, 2000)
                    } else {
                        // If no session and no code, something is wrong or link expired
                        setStatus('error')
                        setMessage('El enlace de confirmación parece haber expirado o es inválido.')
                    }
                }
            } catch (err: any) {
                console.error('Auth Callback Error:', err)
                setStatus('error')
                setMessage(err.message || 'Error al confirmar la cuenta.')
                toast.error('Error en la confirmación')
            }
        }

        handleAuthCallback()
    }, [navigate])

    const loginTo = { pathname: '/login' as const, search: location.search }

    return (
        <div
            className={cn(
                'min-h-screen bg-gray-50 flex items-center justify-center p-4',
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
                {status === 'loading' && (
                    <>
                        <div className="flex justify-center">
                            <Loader2
                                className={cn(
                                    'h-16 w-16 animate-spin',
                                    isNext ? 'text-primary-600 dark:text-primary-400' : 'text-blue-600',
                                )}
                            />
                        </div>
                        <h2 className={cn('text-2xl font-bold', isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900')}>
                            {message}
                        </h2>
                        <p className={isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}>
                            Estamos verificando tus credenciales, por favor espera un momento.
                        </p>
                    </>
                )}

                {status === 'success' && (
                    <>
                        <div className="flex justify-center">
                            <CheckCircle2
                                className={cn(
                                    'h-16 w-16',
                                    isNext ? 'text-primary-600 dark:text-primary-400' : 'text-emerald-500',
                                )}
                            />
                        </div>
                        <h2 className={cn('text-2xl font-bold', isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900')}>
                            ¡Todo listo!
                        </h2>
                        <p className={isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}>{message}</p>
                        <p className={cn('text-sm italic', isNext ? 'text-gray-400 dark:text-gray-500' : 'text-gray-400')}>
                            Redirigiéndote a tu panel...
                        </p>
                    </>
                )}

                {status === 'error' && (
                    <>
                        <div className="flex justify-center">
                            <XCircle className="h-16 w-16 text-red-500 dark:text-red-400" />
                        </div>
                        <h2 className={cn('text-2xl font-bold', isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900')}>
                            Hubo un problema
                        </h2>
                        <p className={isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}>{message}</p>
                        <div className="pt-4">
                            <button
                                type="button"
                                onClick={() => navigate(loginTo)}
                                className={cn(
                                    'w-full py-3 px-4 rounded-xl font-bold transition-colors',
                                    isNext
                                        ? 'bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-600/25'
                                        : 'bg-gray-900 text-white hover:bg-gray-800',
                                )}
                            >
                                Volver al Inicio de Sesión
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}

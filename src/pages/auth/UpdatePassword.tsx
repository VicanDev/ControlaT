import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../services/supabase'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Lock, CheckCircle, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { securityLogger } from '../../services/securityLogger'
import { cn } from '@/lib/utils'

interface UpdatePasswordProps {
    variant?: 'default' | 'next'
}

export default function UpdatePassword({ variant = 'default' }: UpdatePasswordProps) {
    const isNext = variant === 'next'
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [success, setSuccess] = useState(false)
    const navigate = useNavigate()

    // Ensure user is authenticated (link in email logs them in automatically)
    useEffect(() => {
        // If no session, supabase might still be processing the hash
        supabase.auth.onAuthStateChange(async (event) => {
            if (event === 'PASSWORD_RECOVERY') {
                // Should potentially show a message
            }
        })
    }, [])

    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const { error, data } = await supabase.auth.updateUser({
                password: password,
                data: { has_password: true }
            })

            if (error) throw error

            // OWASP A09: Log password change
            if (data.user) {
                securityLogger.logPasswordChange(data.user.id)
            }

            setSuccess(true)
            toast.success('Contraseña actualizada correctamente')

            setTimeout(() => {
                navigate('/vista-general')
            }, 2000)

        } catch (error: any) {
            toast.error(error.message || 'Error al actualizar contraseña')
        } finally {
            setLoading(false)
        }
    }

    if (success) {
        return (
            <div
                className={cn(
                    'min-h-screen bg-gray-50 flex items-center justify-center p-4',
                    isNext && 'min-h-[100dvh] dark:bg-slate-950',
                )}
            >
                <div
                    className={cn(
                        'max-w-md w-full rounded-3xl p-8 text-center space-y-6',
                        isNext
                            ? 'bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)]'
                            : 'bg-white shadow-xl',
                    )}
                >
                    <div
                        className={cn(
                            'w-16 h-16 rounded-full flex items-center justify-center mx-auto animate-bounce',
                            isNext ? 'bg-green-100 dark:bg-green-950/50 text-green-600 dark:text-green-400' : 'bg-green-100 text-green-600',
                        )}
                    >
                        <CheckCircle size={32} />
                    </div>
                    <h2 className={cn('text-2xl font-bold', isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900')}>
                        ¡Contraseña Actualizada!
                    </h2>
                    <p className={isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}>Redirigiendo al panel...</p>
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
                    <div className="absolute top-[-10%] right-[-10%] w-[60%] h-[70%] bg-white/10 rounded-full blur-[120px] animate-pulse-slow" />
                    <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[60%] bg-emerald-400/20 rounded-full blur-[100px] animate-pulse-slow delay-700" />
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
                    <h2
                        className={cn(
                            'text-3xl font-bold tracking-tight',
                            isNext ? 'text-gray-900 dark:text-white' : 'text-gray-900',
                        )}
                    >
                        Nueva Contraseña
                    </h2>
                    <p className={isNext ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}>
                        Ingresa tu nueva contraseña para asegurar tu cuenta.
                    </p>
                </div>

                <form onSubmit={handleUpdate} className="space-y-6">
                    <div className="space-y-1">
                        <label
                            className={cn(
                                'text-sm font-medium ml-1',
                                isNext ? 'text-gray-700 dark:text-gray-300' : 'text-gray-700',
                            )}
                        >
                            Nueva Contraseña
                        </label>
                        <div className="relative">
                            <Input
                                type={showPassword ? 'text' : 'password'}
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                minLength={6}
                                className="pl-10 pr-10 h-12 rounded-xl bg-slate-50 dark:bg-slate-100 border-slate-200 dark:border-slate-300 shadow-sm hover:border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-colors text-slate-900 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                            />
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                                <Lock size={18} />
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <Button
                        type="submit"
                        className={cn(
                            'w-full h-12 text-base transition-all duration-300 active:scale-[0.98]',
                            isNext
                                ? 'rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25'
                                : 'rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-0 shadow-xl shadow-emerald-600/30 text-white',
                        )}
                        isLoading={loading}
                    >
                        Actualizar Contraseña
                    </Button>
                </form>
            </div>
        </div>
    )
}

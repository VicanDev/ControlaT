import { useState, type ReactNode } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useAcceptInvitation, useInvitationByToken } from '../hooks/useJointAccount'
import { Card as LegacyCard } from '../components/ui/Card'
import { Card as NextCard } from '../ui-next/components/Card'
import { Button } from '../components/ui/Button'
import { CheckCircle, AlertTriangle, ArrowRight, LogIn, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface InvitePageProps {
    variant?: 'default' | 'next'
}

export default function InvitePage({ variant = 'default' }: InvitePageProps) {
    const isNext = variant === 'next'
    const Card = isNext ? NextCard : LegacyCard
    const { token } = useParams<{ token: string }>()
    const navigate = useNavigate()
    const { user, loading: authLoading } = useAuth()

    // Hooks
    const { data: invitation, isLoading: inviteLoading, error: inviteError } = useInvitationByToken(token)
    const acceptInvitation = useAcceptInvitation()

    const [isProcessing, setIsProcessing] = useState(false)

    // Handle acceptance
    const handleAccept = async () => {
        if (!token) return

        setIsProcessing(true)
        try {
            await acceptInvitation.mutateAsync({ token })
            // Success handled by hook toast
            // Redirect to dashboard or joint account settings after delay
            setTimeout(() => navigate('/joint-account'), 1500)
        } catch (error) {
            console.error(error)
            setIsProcessing(false)
        }
    }

    const shell = (inner: ReactNode) => (
        <div
            className={cn(
                'flex items-center justify-center p-4',
                isNext
                    ? 'min-h-[100dvh] bg-gray-50 dark:bg-slate-950'
                    : 'min-h-screen bg-gray-50 dark:bg-slate-900',
            )}
        >
            <div className={cn('w-full', isNext ? 'max-w-md mx-auto' : '')}>{inner}</div>
        </div>
    )

    const registerHref =
        token && invitation
            ? `/register?redirect=${encodeURIComponent(`/invite/${token}`)}&email=${encodeURIComponent(invitation.invitee_email)}`
            : '/register'

    // Loading State
    if (authLoading || inviteLoading) {
        return shell(
            <div className="flex items-center justify-center py-24">
                <Loader2
                    className={cn('animate-spin', isNext ? 'text-primary-500' : 'text-primary-600')}
                    size={40}
                />
            </div>,
        )
    }

    // Error State (Invalid Token)
    if (!invitation || inviteError) {
        return shell(
            <Card className={cn('w-full text-center space-y-4', isNext ? 'p-8' : 'max-w-md p-8')}>
                <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto text-red-600">
                    <AlertTriangle size={32} />
                </div>
                <h1
                    className={cn(
                        'text-gray-900 dark:text-white',
                        isNext ? 'text-2xl font-black tracking-tight' : 'text-2xl font-bold',
                    )}
                >
                    Invitación inválida
                </h1>
                <p className="text-gray-500 dark:text-gray-400">
                    El enlace no es válido o ha expirado. Pide que te envíen uno nuevo.
                </p>
                <Button onClick={() => navigate('/')} variant="outline" className={cn('w-full', isNext && 'rounded-xl border-gray-200 dark:border-white/10')}>
                    Ir al inicio
                </Button>
            </Card>,
        )
    }

    // Case 1: User NOT logged in
    if (!user) {
        return shell(
            <Card className={cn('w-full space-y-6', isNext ? 'p-8' : 'max-w-md p-8')}>
                <div className="text-center space-y-2">
                    <div
                        className={cn(
                            'w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4',
                            isNext
                                ? 'bg-primary-50 dark:bg-primary-900/25 text-primary-600'
                                : 'bg-blue-100 dark:bg-blue-900/20 text-blue-600',
                        )}
                    >
                        <LogIn size={32} />
                    </div>
                    <h1
                        className={cn(
                            'text-gray-900 dark:text-white',
                            isNext ? 'text-2xl font-black tracking-tight' : 'text-2xl font-bold',
                        )}
                    >
                        Cuenta mancomunada
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400">
                        <strong>{invitation.inviter_profile?.full_name || invitation.inviter_profile?.email}</strong> te ha invitado a unirte.
                    </p>
                    <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-sm text-amber-800 dark:text-amber-200 text-left">
                        Para aceptar, inicia sesión o crea una cuenta con: <strong>{invitation.invitee_email}</strong>
                    </div>
                </div>

                <div className="space-y-3">
                    <Link to={`/login?redirect=${encodeURIComponent(`/invite/${token}`)}`}>
                        <Button
                            className={cn(
                                'w-full h-12 text-lg',
                                isNext && 'rounded-xl bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-600/25',
                            )}
                        >
                            Iniciar sesión <ArrowRight className="ml-2 inline" size={18} />
                        </Button>
                    </Link>
                    <Link to={registerHref}>
                        <Button variant="outline" className={cn('w-full h-12', isNext && 'rounded-xl border-gray-200 dark:border-white/10')}>
                            Crear cuenta nueva
                        </Button>
                    </Link>
                </div>
            </Card>,
        )
    }

    // Case 2: User Logged in BUT wrong email
    if (user.email?.toLowerCase() !== invitation.invitee_email.toLowerCase()) {
        return shell(
            <Card className={cn('w-full text-center space-y-4', isNext ? 'p-8' : 'max-w-md p-8')}>
                <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/20 rounded-full flex items-center justify-center mx-auto text-amber-600">
                    <AlertTriangle size={32} />
                </div>
                <h1 className={cn('text-gray-900 dark:text-white', isNext ? 'text-2xl font-black' : 'text-2xl font-bold')}>
                    Correo distinto
                </h1>
                <p className="text-gray-500 dark:text-gray-400">
                    La invitación es para <strong>{invitation.invitee_email}</strong>; iniciaste sesión como <strong>{user.email}</strong>.
                </p>
                <p className="text-sm text-gray-400">Cierra sesión e ingresa con la cuenta correcta.</p>
                <Button onClick={() => navigate('/login')} variant="outline" className={cn('w-full', isNext && 'rounded-xl')}>
                    Cambiar de cuenta
                </Button>
            </Card>,
        )
    }

    // Case 3: All Good - Show Accept Button
    return shell(
        <Card className={cn('w-full text-center space-y-6', isNext ? 'p-8' : 'max-w-md p-8')}>
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto text-green-600 mb-2">
                <CheckCircle size={40} />
            </div>

            <div className="space-y-2">
                <h1 className={cn('text-gray-900 dark:text-white', isNext ? 'text-3xl font-black' : 'text-3xl font-black')}>
                    ¡Hola, {user.user_metadata?.full_name || 'Usuario'}!
                </h1>
                <p className="text-lg text-gray-600 dark:text-gray-300">
                    <span className="font-semibold text-primary-600 dark:text-primary-400">
                        {invitation.inviter_profile?.full_name || 'Alguien'}
                    </span>{' '}
                    te invita a gestionar finanzas juntos.
                </p>
            </div>

            <div
                className={cn(
                    'rounded-xl p-4 border text-left',
                    isNext ? 'bg-gray-50 dark:bg-slate-800/80 border-gray-100 dark:border-white/5' : 'bg-gray-50 dark:bg-slate-800 border-gray-100 dark:border-slate-700',
                )}
            >
                <ul className="text-sm space-y-2 text-gray-600 dark:text-gray-400">
                    <li>✅ Ver y añadir transacciones</li>
                    <li>✅ Presupuestos y metas compartidos</li>
                    <li>✅ Mismos reportes para ambos</li>
                </ul>
            </div>

            <Button
                onClick={handleAccept}
                isLoading={isProcessing || acceptInvitation.isPending}
                className={cn(
                    'w-full h-14 text-lg',
                    isNext
                        ? 'rounded-xl bg-primary-600 hover:bg-primary-700 shadow-lg shadow-primary-600/25'
                        : 'bg-green-600 hover:bg-green-700 shadow-lg shadow-green-500/30',
                )}
            >
                Aceptar invitación
            </Button>

            <Button variant="ghost" onClick={() => navigate('/')} className="text-gray-400 hover:text-gray-600">
                Decidir luego
            </Button>
        </Card>,
    )
}

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, BellRing, X } from 'lucide-react'
import OneSignal from 'react-onesignal'
import { isIOS } from '@/utils/device'
import toast from 'react-hot-toast'
import { supabase } from '@/services/supabase'

export function PushPromptCard() {
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        checkNotificationStatus()
    }, [])

    const checkNotificationStatus = async () => {
        try {
            const optedIn = await OneSignal.User.PushSubscription.optedIn

            // Show only if not subscribed. Once they dismiss, we don't show again (they can enable from Perfil).
            const userDismissed = localStorage.getItem('hide_push_prompt_v2') === 'true'
            if (optedIn === false && !userDismissed) {
                setIsVisible(true)
            }
        } catch (error) {
            console.error('Error checking OneSignal status:', error)
        }
    }

    const handleDismiss = () => {
        setIsVisible(false)
        localStorage.setItem('hide_push_prompt_v2', 'true') // No volver a mostrar; pueden activar desde Perfil si quieren
    }

    const handleSubscribe = () => {
        // iOS/Safari: Slidedown no dispara el prompt nativo. Usar requestPermission directo.
        // No usar await antes del prompt: Safari requiere gesto de usuario síncrono.
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session?.user?.id) OneSignal.login(session.user.id).catch(() => {})
        })
        if (isIOS()) OneSignal.Notifications.requestPermission()
        else OneSignal.Slidedown.promptPush()

        // Re-check after a delay to give OS time to register
        setTimeout(async () => {
                const optedIn = await OneSignal.User.PushSubscription.optedIn
                if (optedIn) {
                    setIsVisible(false)
                    toast.success('¡Notificaciones activadas!')
                } else {
                    // They probably hit "Block" or dismissed the native prompt
                    handleDismiss()
                }
            }, 3000)
    }

    if (!isVisible) return null

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0, y: -20, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, height: 0, scale: 0.95, filter: 'blur(4px)' }}
                    className="mb-8"
                >
                    <div className="bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-indigo-900/40 dark:via-purple-900/40 dark:to-pink-900/40 border border-indigo-200/50 dark:border-indigo-500/30 rounded-3xl p-6 relative overflow-hidden backdrop-blur-xl shadow-lg shadow-indigo-500/5">
                        {/* Background Decorations */}
                        <div className="absolute -top-10 -right-10 w-32 h-32 bg-indigo-500/20 blur-3xl rounded-full pointer-events-none" />
                        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-purple-500/20 blur-3xl rounded-full pointer-events-none" />

                        <button
                            onClick={handleDismiss}
                            className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors bg-white/50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-700 p-2 rounded-full"
                            title="No mostrar de nuevo"
                        >
                            <X size={16} />
                        </button>

                        <div className="flex flex-col md:flex-row items-start md:items-center gap-6 relative z-10 w-full pr-8">
                            <div className="flex-shrink-0 relative">
                                <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 rounded-full animate-pulse" />
                                <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center text-white shadow-xl rotate-3 hover:rotate-0 transition-transform">
                                    <BellRing size={32} className="animate-wiggle" />
                                </div>
                            </div>

                            <div className="flex-1">
                                <h3 className="text-xl font-black text-gray-900 dark:text-white mb-2 tracking-tight">
                                    Mantente al día con alertas importantes 🔔
                                </h3>
                                <p className="text-gray-600 dark:text-gray-300 mb-0 font-medium leading-relaxed">
                                    Activa las notificaciones para recibir recordatorios de deudas, tarjetas y suscripciones antes de que venzan. Sin esto no podremos avisarte a tiempo.
                                </p>
                            </div>

                            <div className="flex-shrink-0 flex flex-col sm:flex-row gap-3 w-full md:w-auto mt-4 md:mt-0">
                                <button
                                    onClick={handleDismiss}
                                    className="px-6 py-3 rounded-xl font-bold text-sm text-gray-600 dark:text-gray-300 hover:bg-white/50 dark:hover:bg-slate-800/50 transition-colors border border-transparent hover:border-gray-200 dark:hover:border-slate-700 w-full sm:w-auto"
                                >
                                    Quizás después
                                </button>
                                <button
                                    onClick={handleSubscribe}
                                    className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl font-black text-sm transition-all shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 active:translate-y-0 w-full sm:w-auto flex items-center justify-center gap-2"
                                >
                                    <Bell size={18} />
                                    Activar Avisos
                                </button>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    )
}

import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Sparkles, LayoutDashboard, Wallet, Target, Sparkle, ArrowRight, Smartphone, Compass } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { cn } from '@/lib/utils'
import { supabase } from '../services/supabase'

/**
 * Muestra la pantalla de activación exitosa para usuarios que registraron desde la app móvil.
 * Obtiene los tokens de la sesión actual y los pasa a la app vía deep link,
 * permitiendo que la app abra ya con la sesión activa sin pedir login.
 */
function AppOpenWithSession() {
    const navigate = useNavigate()
    const [appDeepLink, setAppDeepLink] = useState('controlat://open')
    const [sessionLoaded, setSessionLoaded] = useState(false)

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session?.access_token && session?.refresh_token) {
                const at = encodeURIComponent(session.access_token)
                const rt = encodeURIComponent(session.refresh_token)
                setAppDeepLink(`controlat://auth/session?access_token=${at}&refresh_token=${rt}`)
            }
            setSessionLoaded(true)
        }).catch((err) => {
            console.error("WelcomePage session fetch error:", err)
            setSessionLoaded(true)
        })
    }, [])

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-outfit">
            <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary-500/15 rounded-full blur-[100px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-500/15 rounded-full blur-[100px]" />
            </div>
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.15)] overflow-hidden z-10 relative p-8 text-center flex flex-col items-center">
                <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-950/30 flex items-center justify-center text-primary-600 mb-6 border border-primary-100/50 dark:border-primary-900/20">
                    <Smartphone size={32} className="animate-bounce" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white leading-tight">
                    ¡Cuenta activada con éxito! 🎉
                </h1>
                <p className="text-slate-500 dark:text-slate-400 mt-4 text-base leading-relaxed">
                    Te damos la bienvenida a <strong>ControlaT</strong>. Hemos activado tus{' '}
                    <span className="text-primary-600 font-bold dark:text-primary-400">14 días de prueba gratuita del Plan Pro</span> en tu cuenta.
                </p>
                <div className="mt-6 w-full p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl flex items-start gap-3 text-left">
                    <span className="text-xl">🎁</span>
                    <div>
                        <h4 className="font-bold text-emerald-800 dark:text-emerald-400 text-sm">Prueba Premium Activa</h4>
                        <p className="text-xs text-emerald-700/80 dark:text-emerald-400/70 mt-0.5">Presupuestos, sincronización en pareja y asistente con IA incluidos.</p>
                    </div>
                </div>
                <div className="mt-8 w-full space-y-3">
                    <a
                        href={sessionLoaded ? appDeepLink : '#'}
                        className="w-full h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-primary-600/25 transition-all"
                    >
                        <Smartphone size={18} /> Abrir ControlaT
                    </a>
                    <Button
                        variant="ghost"
                        onClick={() => navigate('/vista-general')}
                        className="w-full h-11 text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 font-medium"
                    >
                        Ir al panel web de todos modos
                    </Button>
                </div>
            </div>
        </div>
    )
}

export default function WelcomePage() {
    const navigate = useNavigate()
    const location = useLocation()
    const [step, setStep] = useState(0)
    const [source, setSource] = useState<'web' | 'app'>('web')

    useEffect(() => {
        const params = new URLSearchParams(location.search)
        if (params.get('source') === 'app') {
            setSource('app')
        }
    }, [location])

    const features = [
        {
            icon: LayoutDashboard,
            title: 'Control total de gastos',
            desc: 'Registra tus movimientos diarios al instante y analiza a dónde va tu dinero con reportes interactivos.',
            color: 'bg-blue-500/10 text-blue-500 border-blue-500/20'
        },
        {
            icon: Wallet,
            title: 'Cuentas en pareja',
            desc: 'Conéctate con tu pareja o familia para gestionar presupuestos compartidos y sincronizar carteras en tiempo real.',
            color: 'bg-purple-500/10 text-purple-500 border-purple-500/20'
        },
        {
            icon: Target,
            title: 'Metas y Presupuestos',
            desc: 'Define presupuestos mensuales por categoría y establece metas de ahorro automáticas para cumplir tus sueños.',
            color: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
        },
        {
            icon: Sparkle,
            title: 'Asistente IA Financiera',
            desc: 'Pregúntale a nuestro bot con Inteligencia Artificial, registra movimientos por texto y recibe consejos para ahorrar más.',
            color: 'bg-amber-500/10 text-amber-500 border-amber-500/20'
        }
    ]

    const handleNext = () => {
        if (step < 2) {
            setStep(step + 1)
        } else {
            handleFinish()
        }
    }

    const handleFinish = async () => {
        if (source === 'web') {
            // Web flow: Redirect to onboarding setup (currency, wallet)
            navigate('/onboarding')
        } else {
            // App flow: Keep onboarding pending in database so the native app triggers it on load
            navigate('/vista-general')
        }
    }

    const slideVariants = {
        initial: { opacity: 0, x: 50 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: -50 }
    }

    if (source === 'app') {
        return (
            <AppOpenWithSession />
        )
    }

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-outfit">
            {/* Background blur animations */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-primary-500/15 rounded-full blur-[100px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-500/15 rounded-full blur-[100px]" />
            </div>

            {/* Navigation Dots */}
            <div className="absolute top-8 left-0 right-0 px-8 flex justify-center gap-2 z-10 w-full max-w-lg mx-auto">
                <div className={cn("h-1.5 rounded-full transition-all duration-300 w-1/3", step >= 0 ? "bg-primary-600" : "bg-slate-200 dark:bg-slate-800")} />
                <div className={cn("h-1.5 rounded-full transition-all duration-300 w-1/3", step >= 1 ? "bg-primary-600" : "bg-slate-200 dark:bg-slate-800")} />
                <div className={cn("h-1.5 rounded-full transition-all duration-300 w-1/3", step >= 2 ? "bg-primary-600" : "bg-slate-200 dark:bg-slate-800")} />
            </div>

            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-white/5 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.15)] overflow-hidden z-10 relative">
                <AnimatePresence mode="wait">
                    {step === 0 && (
                        <motion.div
                            key="slide0"
                            variants={slideVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            transition={{ duration: 0.3 }}
                            className="p-8 text-center flex flex-col items-center"
                        >
                            <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-950/30 flex items-center justify-center text-primary-600 mb-6 border border-primary-100/50 dark:border-primary-900/20">
                                <Sparkles size={32} className="animate-pulse" />
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white leading-tight">
                                ¡Cuenta activada con éxito! 🎉
                            </h1>
                            <p className="text-slate-500 dark:text-slate-400 mt-4 text-base leading-relaxed">
                                Te damos la bienvenida a <strong>ControlaT</strong>. Hemos activado tus <span className="text-primary-600 font-bold dark:text-primary-400">14 días de prueba gratuita del Plan Pro</span> en tu cuenta.
                            </p>
                            <div className="mt-6 w-full p-4 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 rounded-2xl flex items-start gap-3 text-left">
                                <span className="text-xl">🎁</span>
                                <div>
                                    <h4 className="font-bold text-emerald-800 dark:text-emerald-400 text-sm">Prueba Premium Activa</h4>
                                    <p className="text-xs text-emerald-700/80 dark:text-emerald-400/70 mt-0.5">Disfruta de presupuestos, sincronización en pareja y nuestro asistente con Inteligencia Artificial.</p>
                                </div>
                            </div>
                            <Button onClick={handleNext} className="w-full h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl mt-8 font-bold flex items-center justify-center gap-2">
                                Continuar <ArrowRight size={18} />
                            </Button>
                        </motion.div>
                    )}

                    {step === 1 && (
                        <motion.div
                            key="slide1"
                            variants={slideVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            transition={{ duration: 0.3 }}
                            className="p-8"
                        >
                            <h2 className="text-xl font-black text-slate-900 dark:text-white mb-6 text-center">
                                ¿Qué puedes hacer con ControlaT? 🚀
                            </h2>
                            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                                {features.map((f, i) => {
                                    const IconComp = f.icon
                                    return (
                                        <div key={i} className="flex gap-4 items-start">
                                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border", f.color)}>
                                                <IconComp size={20} />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-slate-950 dark:text-white text-sm">{f.title}</h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-normal">{f.desc}</p>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                            <Button onClick={handleNext} className="w-full h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl mt-8 font-bold flex items-center justify-center gap-2">
                                Siguiente <ArrowRight size={18} />
                            </Button>
                        </motion.div>
                    )}

                    {step === 2 && (
                        <motion.div
                            key="slide2"
                            variants={slideVariants}
                            initial="initial"
                            animate="animate"
                            exit="exit"
                            transition={{ duration: 0.3 }}
                            className="p-8 text-center flex flex-col items-center"
                        >
                            <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-950/30 flex items-center justify-center text-primary-600 mb-6 border border-primary-100/50 dark:border-primary-900/20">
                                <Compass size={32} className="animate-spin-slow" />
                            </div>
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-tight">
                                Configura tu cuenta ⚙️
                            </h2>
                            <p className="text-slate-500 dark:text-slate-400 mt-4 text-sm leading-relaxed">
                                ¡Comencemos a personalizar tu experiencia en la web! A continuación seleccionaremos tu tipo de moneda principal y el dinero inicial de tu cartera física.
                            </p>
                            <Button onClick={handleFinish} className="w-full h-12 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl mt-8 font-bold flex items-center justify-center gap-2">
                                Comenzar Configuración 🚀
                            </Button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    )
}

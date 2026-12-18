import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Zap, Smartphone, ShieldCheck, PieChart, Coins, Wallet, Apple, Monitor, Tablet, Star, Users, ChevronDown, Loader2, ChevronLeft, ChevronRight, BellRing, MessageSquare, Cpu, Sparkles, CheckCircle2, Send, FileSpreadsheet } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { ModeToggle } from '../components/ModeToggle'
import { Footer } from '../components/layout/Footer'
import { TrustBar } from '../components/landing/TrustBar'
import { useIsPWA } from '../hooks/useIsPWA'
import { SalesAssistant } from '../components/landing/SalesAssistant'
import { useAuth } from '../context/AuthContext'
import { OfflineShortcutModal } from '../components/offline/OfflineShortcutModal'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { getLandingAccent } from './landingAccent'
import { getPlatform, canShowUpgradeUI } from '../config/platform'
import { motion, AnimatePresence } from 'framer-motion'

interface SpotlightCardProps {
    children: React.ReactNode
    className?: string
    spotlightColor?: string
}

function SpotlightCard({ children, className = "", spotlightColor = "rgba(16, 185, 129, 0.15)" }: SpotlightCardProps) {
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })
    const [isHovered, setIsHovered] = useState(false)

    function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
        const rect = e.currentTarget.getBoundingClientRect()
        setMousePosition({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        })
    }

    return (
        <div
            onMouseMove={handleMouseMove}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className={cn("relative overflow-hidden rounded-3xl border border-slate-200/50 dark:border-white/5 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl transition-all duration-300", className)}
        >
            <div
                className="pointer-events-none absolute -inset-px transition-opacity duration-300"
                style={{
                    opacity: isHovered ? 1 : 0,
                    background: `radial-gradient(300px circle at ${mousePosition.x}px ${mousePosition.y}px, ${spotlightColor}, transparent 70%)`
                }}
            />
            <div className="relative z-10 w-full h-full">{children}</div>
        </div>
    )
}

interface FaqItemProps {
    question: string
    answer: string
    faqChevron: string
}

function FaqItem({ question, answer, faqChevron }: FaqItemProps) {
    const [isOpen, setIsOpen] = useState(false)

    return (
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-900/50 overflow-hidden transition-all duration-300 hover:border-emerald-500/20 dark:hover:border-emerald-500/20">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-6 text-left font-semibold text-slate-900 dark:text-white hover:bg-slate-100/30 dark:hover:bg-slate-800/10 transition-colors focus:outline-none"
            >
                <span className="pr-4">{question}</span>
                <motion.span
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ type: "spring", stiffness: 200, damping: 20 }}
                    className="shrink-0"
                >
                    <ChevronDown size={20} className={faqChevron} />
                </motion.span>
            </button>
            <AnimatePresence initial={false}>
                {isOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 200, damping: 25 }}
                    >
                        <div className="px-6 pb-6 text-slate-600 dark:text-slate-400 text-sm leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-4 bg-slate-100/[0.1] dark:bg-slate-950/[0.1]">
                            {answer}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

const backgroundParticles = [
    { id: 1, size: 4, left: "12%", delay: 0, duration: 16 },
    { id: 2, size: 6, left: "28%", delay: 3, duration: 20 },
    { id: 3, size: 3, left: "42%", delay: 6, duration: 24 },
    { id: 4, size: 8, left: "58%", delay: 1, duration: 18 },
    { id: 5, size: 5, left: "72%", delay: 4, duration: 15 },
    { id: 6, size: 7, left: "88%", delay: 8, duration: 22 },
    { id: 7, size: 4, left: "8%", delay: 5, duration: 19 },
    { id: 8, size: 6, left: "22%", delay: 2, duration: 21 },
    { id: 9, size: 4, left: "52%", delay: 9, duration: 17 },
    { id: 10, size: 5, left: "78%", delay: 3, duration: 23 },
]

const TESTIMONIALS = [
    {
        id: 1,
        initials: "CG",
        name: "Carlos G.",
        role: "Usuario desde 2024",
        text: "Me salvó de vivir mes a mes. Ahora sé exactamente dónde se va el dinero y hasta puedo ahorrar sin sentir que me limito.",
        stars: 5,
        color: "rgba(16, 185, 129, 0.1)"
    },
    {
        id: 2,
        initials: "MR",
        name: "Martín y Rosa",
        role: "Pareja, plan compartido",
        text: "La mejor app financiera peruana. La conecté con mi novia y por fin dejamos de pelearnos por los gastos en común. ¡Brillante!",
        stars: 5,
        color: "rgba(59, 130, 246, 0.1)"
    },
    {
        id: 3,
        initials: "AL",
        name: "Ana L.",
        role: "Usuario móvil",
        text: "Muchísimo mejor que mi viejo Excel. Es tan rápida en el celular que anoto los gastos apenas salgo del supermercado.",
        stars: 5,
        color: "rgba(139, 92, 246, 0.1)"
    },
    {
        id: 4,
        initials: "JK",
        name: "Juan Pablo K.",
        role: "Usuario Plus",
        text: "La funcionalidad de copiar y pegar alertas de SMS de bancos ahorra horas de registro manual. Superó mis expectativas.",
        stars: 5,
        color: "rgba(245, 158, 11, 0.1)"
    },
    {
        id: 5,
        initials: "SM",
        name: "Sofía M.",
        role: "Emprendedora",
        text: "Tengo finanzas separadas para mi emprendimiento y ControlaT me permite cambiar de cuenta en segundos. ¡Increíblemente cómoda!",
        stars: 5,
        color: "rgba(236, 72, 153, 0.1)"
    }
]

interface LandingProps {
    variant?: 'default' | 'next'
    /**
     * Rutas bajo UI Next (PWA/TWA/dev móvil): siempre pantalla de bienvenida app, nunca el marketing web.
     * Evita mostrar el landing largo si `useIsPWA` falla en un arranque en frío del TWA.
     */
    appShellOnly?: boolean
}

export default function Landing({ variant = 'default', appShellOnly = false }: LandingProps) {
    const isPWA = useIsPWA()
    const { session, loading } = useAuth()
    const navigate = useNavigate()
    const [searchParams] = useSearchParams()
    const platform = getPlatform()
    const isRestricted = platform === 'PLAY_STORE'

    // Quick offline entry state
    const [offlineModalOpen, setOfflineModalOpen] = useState(false)
    const [offlineActionType, setOfflineActionType] = useState<'add_expense' | 'add_income' | 'voice_expense' | 'smart_paste'>('add_expense')

    const [activeDemoTab, setActiveDemoTab] = useState<'ai' | 'charts' | 'couple'>('ai')
    const [activeTestimonial, setActiveTestimonial] = useState(0)

    const action = searchParams.get('action')



    // Autoplay for testimonials carousel (Dynamic and alive UX)
    useEffect(() => {
        const timer = setInterval(() => {
            setActiveTestimonial((prev) => (prev + 1) % TESTIMONIALS.length)
        }, 6000)
        return () => clearInterval(timer)
    }, [])

    // Interactive Sandbox AI variables
    const [demoPrompt, setDemoPrompt] = useState<string | null>(null)
    const [demoResult, setDemoResult] = useState<{ category: string; icon: string; amount: string; account: string } | null>(null)
    const [demoTrigger, setDemoTrigger] = useState(0)

    const [sandboxStage, setSandboxStage] = useState<'idle' | 'typing' | 'loading' | 'success'>('idle')
    const [sandboxText, setSandboxText] = useState('')
    const [sandboxResult, setSandboxResult] = useState<{ category: string; icon: string; amount: string; account: string } | null>(null)

    const runSandboxDemo = (promptText: string, category: string, icon: string, amount: string, account: string) => {
        setDemoPrompt(promptText)
        setDemoResult({ category, icon, amount, account })
        setDemoTrigger(prev => prev + 1)
    }

    useEffect(() => {
        if (!demoPrompt) {
            setSandboxStage('idle')
            setSandboxText('')
            setSandboxResult(null)
            return
        }

        setSandboxStage('typing')
        setSandboxText('')
        setSandboxResult(null)

        let index = 0
        let currentText = ""
        let isCancelled = false
        let timeoutId: any = null

        const interval = setInterval(() => {
            if (isCancelled) return

            if (index < demoPrompt.length) {
                currentText += demoPrompt.charAt(index)
                setSandboxText(currentText)
                index++
            } else {
                clearInterval(interval)
                setSandboxStage('loading')
                
                timeoutId = setTimeout(() => {
                    if (isCancelled) return
                    setSandboxStage('success')
                    setSandboxResult(demoResult)
                }, 1000)
            }
        }, 30)

        return () => {
            isCancelled = true
            clearInterval(interval)
            if (timeoutId) {
                clearTimeout(timeoutId)
            }
        }
    }, [demoPrompt, demoResult, demoTrigger])

    useEffect(() => {
        // If there's an action in the URL...
        if (action) {
            if (session) {
                // User is authenticated, redirect them INTO the app with the param intact
                navigate(`/vista-general?${searchParams.toString()}`, { replace: true })
            } else if (!loading) {
                // User is NOT authenticated: save for replay after login and show offline modal
                if (action === 'add_expense' || action === 'add_income' || action === 'voice_expense' || action === 'smart_paste') {
                    localStorage.setItem('controlat_pending_action', action)
                    setOfflineActionType(action as 'add_expense' | 'add_income' | 'voice_expense' | 'smart_paste')
                    setOfflineModalOpen(true)
                }
            }
        } else if (session && !loading) {
            // Normal redirect for logged in users returning to landing page
            navigate('/vista-general', { replace: true })
        }
    }, [action, session, loading, navigate, searchParams])

    const isNext = variant === 'next'
    const ax = getLandingAccent(isNext)

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0F172A] flex items-center justify-center">
                <Loader2 className={`h-8 w-8 animate-spin ${ax.loaderSpin}`} />
            </div>
        )
    }

    // 📱 MOBILE / APP WELCOME SCREEN (PWA / TWA / shell Next)
    const showAppWelcome = isPWA || appShellOnly || isRestricted
    if (showAppWelcome) {
        const pwaFloatingBubbles = [
            { id: 1, size: 40, x: '10%', y: '15%', delay: 0, color: 'from-emerald-500/10 to-teal-500/10' },
            { id: 2, size: 60, x: '80%', y: '20%', delay: 1, color: 'from-blue-500/10 to-primary-500/10' },
            { id: 3, size: 50, x: '20%', y: '75%', delay: 0.5, color: 'from-lime-500/10 to-emerald-500/10' },
            { id: 4, size: 70, x: '75%', y: '65%', delay: 1.5, color: 'from-primary-500/5 to-purple-500/5' },
        ]

        return (
            <div className={ax.pwaRoot}>
                <div className="absolute inset-0 bg-[url('/noise.svg')] opacity-20 pointer-events-none mix-blend-soft-light" />
                <div className={ax.pwaGradMain} />
                <div className={ax.pwaBlob} />
                <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-blue-600/10 rounded-full blur-[100px]" />

                {/* Floating animated elements in PWA background */}
                {pwaFloatingBubbles.map((bubble) => (
                    <motion.div
                        key={bubble.id}
                        className={`absolute rounded-full bg-gradient-to-br ${bubble.color} blur-[2px] border border-white/5`}
                        style={{
                            width: bubble.size,
                            height: bubble.size,
                            left: bubble.x,
                            top: bubble.y,
                        }}
                        animate={{
                            y: [0, -15, 0],
                            x: [0, 8, 0],
                            rotate: [0, 180, 360],
                        }}
                        transition={{
                            duration: 6 + bubble.id * 2,
                            repeat: Infinity,
                            ease: 'easeInOut',
                            delay: bubble.delay,
                        }}
                    />
                ))}

                <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
                    <motion.div 
                        className="mb-8"
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                    >
                        <motion.div 
                            className="mx-auto mb-6 flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl bg-transparent"
                            whileHover={{ scale: 1.05, rotate: 5 }}
                            whileTap={{ scale: 0.95 }}
                        >
                            <img
                                src="/logo-transparent.png"
                                alt="ControlaT Logo"
                                className="relative z-10 h-full w-full object-contain drop-shadow-md"
                            />
                        </motion.div>
                        <h1 className="mb-2 text-4xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-emerald-400">ControlaT</h1>
                        <div className={ax.pwaLine} />
                    </motion.div>

                    <div className="mx-auto max-w-xs space-y-6">
                        <motion.h2 
                            className="text-2xl font-semibold leading-tight text-slate-100"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.8, delay: 0.2 }}
                        >
                            Lo que no se mide, no se controla. <br />
                            <span className={`font-bold ${ax.pwaHighlight}`}>Empieza aquí.</span>
                        </motion.h2>
                        
                        <motion.p 
                            className="px-2 text-sm leading-relaxed text-slate-400"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.8, delay: 0.4 }}
                        >
                            Gestiona gastos, visualiza tu futuro y toma el control total de tu dinero con Inteligencia Artificial.
                        </motion.p>
                    </div>

                    <motion.div 
                        className="mt-10 flex flex-wrap justify-center gap-3 opacity-90"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6, delay: 0.6 }}
                    >
                        <div className={`flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold ${ax.pwaHighlight}`}>
                            <ShieldCheck size={14} className={ax.pwaHighlight} />
                            Privado
                        </div>
                        <div className="flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300">
                            <Zap size={14} className="text-amber-400" />
                            Rápido
                        </div>
                        <div className="flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300">
                            <Wallet size={14} className="text-blue-400" />
                            Simple
                        </div>
                    </motion.div>
                </div>

                <motion.div
                    className={cn(
                        'relative z-10 mx-auto w-full max-w-sm space-y-4 p-6',
                        isNext ? 'pb-[max(2.5rem,env(safe-area-inset-bottom,0px))]' : 'pb-10',
                    )}
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.5 }}
                >
                    <Link to="/register" className="block w-full">
                        <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                            <Button
                                size="lg"
                                className={ax.pwaCta}
                            >
                                Crear cuenta gratis
                            </Button>
                        </motion.div>
                    </Link>

                    <Link to="/login" className="block w-full">
                        <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                            <Button
                                variant="ghost"
                                size="lg"
                                className="h-14 w-full rounded-2xl border border-white/5 bg-white/5 font-semibold text-base text-white transition-all hover:border-white/10 hover:bg-white/10"
                            >
                                Ya tengo cuenta
                            </Button>
                        </motion.div>
                    </Link>

                    <p className="mt-4 text-center text-[10px] text-slate-500">
                        Al continuar, aceptas nuestros Términos y Política de Privacidad.
                    </p>
                </motion.div>

                <OfflineShortcutModal
                    isOpen={offlineModalOpen}
                    onClose={() => {
                        setOfflineModalOpen(false)
                        navigate('/', { replace: true })
                    }}
                    defaultType={offlineActionType}
                />
            </div>
        )
    }

    // 🖥️ WEB LANDING PAGE (Marketing Optimized)
    return (
        <div className={ax.webRoot}>

            {/* Living Noise Grain Overlay */}
            <div className="fixed inset-[-100%] z-50 pointer-events-none noise-overlay animate-noise" />

            {/* Background Texture - 'Money' feel */}
            <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05]"
                style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)', backgroundSize: '32px 32px' }}>
            </div>

            {/* Ambient Glows */}
            {/* Ambient Glows - Absolute to prevent scroll lag */}
            <div className="absolute top-0 inset-x-0 h-[800px] z-0 pointer-events-none overflow-hidden">
                <div className={ax.ambientGlow} />
            </div>

            {/* Top Announcement Banner */}
            {canShowUpgradeUI(platform) && (
                <div className={ax.topBanner}>
                    <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-sm font-medium">
                        <span>14 días de prueba Pro gratis. Sin tarjeta. Cancela cuando quieras.</span>
                        <Link to="/register" className={ax.topBannerLink}>
                            Activar prueba gratis
                        </Link>
                    </div>
                </div>
            )}

            {/* Navbar */}
            <nav className={ax.navBar}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-20 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2.5 group">
                        <img 
                            src="/logo-transparent.png" 
                            alt="ControlaT Logo" 
                            className="w-9 h-9 sm:w-10 sm:h-10 object-contain drop-shadow-sm transition-transform group-hover:scale-105" 
                        />
                        <span className={ax.brandWord}>Controla<span className="text-emerald-500 font-black">T</span></span>
                    </Link>

                    <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
                        <ModeToggle />
                        <a href="#faq">
                            <Button
                                variant="ghost"
                                size="sm"
                                className={ax.ghostNavMd}
                            >
                                FAQ
                            </Button>
                        </a>
                        <Link to="/blog">
                            <Button
                                variant="ghost"
                                size="sm"
                                className={ax.ghostNav}
                            >
                                Blog
                            </Button>
                        </Link>
                        {!isPWA && (
                            <Link to="/premium">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className={ax.ghostNavSmOnly}
                                >
                                    Planes
                                </Button>
                            </Link>
                        )}
                        <Link to="/login">
                            <Button
                                variant="ghost"
                                size="sm"
                                className={ax.ghostNav}
                            >
                                Ingresar
                            </Button>
                        </Link>
                        <Link to="/register">
                            <Button
                                size="sm"
                                className={ax.navCta}
                            >
                                Comenzar
                            </Button>
                        </Link>
                    </div>
                </div>
            </nav>
            
            {/* 🌲 MASTER BACKGROUND CONTAINER - Covers Hero + Ticker */}
            <div className="relative overflow-hidden bg-[#fafafa] dark:bg-gradient-to-b dark:from-[#0a0f1d] dark:via-[#070a13] dark:to-[#03050a] transition-colors duration-300">
                {/* Tech Grid Pattern with Radial Gradient Mask */}
                <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.35] dark:opacity-[0.65] bg-[linear-gradient(to_right,rgba(16,185,129,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(16,185,129,0.08)_1px,transparent_1px)] dark:bg-[linear-gradient(to_right,rgba(16,185,129,0.18)_1px,transparent_1px),linear-gradient(to_bottom,rgba(16,185,129,0.18)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_80%,transparent_100%)] animate-grid-scroll" />

                {/* Floating ambient particles */}
                <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
                    {backgroundParticles.map((p) => (
                        <motion.div
                            key={p.id}
                            className="absolute rounded-full bg-emerald-400 dark:bg-emerald-300 pointer-events-none shadow-[0_0_8px_rgba(52,211,153,0.3)]"
                            style={{
                                width: p.size,
                                height: p.size,
                                left: p.left,
                                bottom: "-10px",
                            }}
                            animate={{
                                y: ["0px", "-1200px"],
                                x: ["0px", Math.sin(p.id) * 40 + "px"],
                                opacity: [0, 0.7, 0.7, 0],
                            }}
                            transition={{
                                duration: p.duration,
                                repeat: Infinity,
                                ease: "linear",
                                delay: p.delay,
                            }}
                        />
                    ))}
                </div>

                {/* Shifting Gradient Glow Orbs */}
                <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
                    <motion.div 
                        className="absolute -top-[10%] left-[10%] w-[500px] h-[500px] rounded-full bg-emerald-500/20 dark:bg-emerald-500/12 blur-[90px]"
                        animate={{
                            x: [0, 40, -40, 0],
                            y: [0, -30, 30, 0],
                        }}
                        transition={{
                            duration: 12,
                            repeat: Infinity,
                            ease: "easeInOut"
                        }}
                    />
                    <motion.div 
                        className="absolute top-[20%] right-[2%] w-[600px] h-[600px] rounded-full bg-blue-500/15 dark:bg-blue-600/8 blur-[110px]"
                        animate={{
                            x: [0, -50, 30, 0],
                            y: [0, 40, -30, 0],
                        }}
                        transition={{
                            duration: 16,
                            repeat: Infinity,
                            ease: "easeInOut",
                            delay: 1
                        }}
                    />
                </div>

                {/* Extremely Subtle Trees Overlay to maintain original context organically */}
                <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.06] dark:opacity-[0.02] mix-blend-overlay">
                    <img 
                        src="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?q=80&w=2560&auto=format&fit=crop" 
                        alt="Sunlit Forest Master Background" 
                        className="w-full h-full object-cover"
                        loading="eager"
                    />
                </div>

                {/* Hero Section */}
                <section className="relative z-10 pt-16 pb-16 lg:pt-24 lg:pb-32 px-6">
                    <div className="max-w-7xl mx-auto">
                        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
                            <motion.div 
                                className="space-y-6 lg:space-y-8 text-center lg:text-left"
                                initial="hidden"
                                animate="visible"
                                variants={{
                                    hidden: { opacity: 0 },
                                    visible: {
                                        opacity: 1,
                                        transition: {
                                            staggerChildren: 0.1
                                        }
                                    }
                                }}
                            >
                                <motion.div 
                                    className={ax.heroPill}
                                    variants={{
                                        hidden: { opacity: 0, y: -20 },
                                        visible: { opacity: 1, y: 0 }
                                    }}
                                >
                                    <span className={ax.heroPillDot} />
                                    💬 Asistente WhatsApp 24/7 + App Web y Android
                                </motion.div>

                                <motion.h1 
                                    className={cn(ax.heroTitle, "drop-shadow-sm")}
                                    variants={{
                                        hidden: { opacity: 0, y: 30 },
                                        visible: { opacity: 1, y: 0 }
                                    }}
                                >
                                    Haz que tu dinero <br />
                                    <span className={cn(ax.heroGrow, "drop-shadow-[0_0_25px_rgba(16,185,129,0.15)]")}>
                                        crezca
                                        <svg className={ax.heroSvgUnderline} viewBox="0 0 100 10" preserveAspectRatio="none">
                                            <motion.path 
                                                d="M0 5 Q 50 10 100 5 L 100 10 L 0 10 Z" 
                                                fill="currentColor"
                                                initial={{ pathLength: 0 }}
                                                animate={{ pathLength: 1 }}
                                                transition={{ duration: 1.2, delay: 0.6, ease: "easeOut" }}
                                            />
                                        </svg>
                                    </span>
                                </motion.h1>

                                <motion.p 
                                    className="text-base sm:text-xl text-slate-600 dark:text-slate-400 max-w-xl mx-auto lg:mx-0 leading-relaxed px-4 lg:px-0"
                                    variants={{
                                        hidden: { opacity: 0, y: 20 },
                                        visible: { opacity: 1, y: 0 }
                                    }}
                                >
                                    <span className={ax.heroLeadBold}>Registra tus gastos por WhatsApp en 3 segundos</span>
                                    o usa nuestra potente suite Web y Android. IA financiera inteligente adaptada a tu ritmo.
                                </motion.p>

                                <motion.div 
                                    className="flex flex-col sm:flex-row items-start justify-center lg:justify-start gap-4 w-full sm:w-auto px-4 lg:px-0"
                                    variants={{
                                        hidden: { opacity: 0, y: 20 },
                                        visible: { opacity: 1, y: 0 }
                                    }}
                                >
                                    <div className="flex flex-col gap-2 w-full sm:w-auto relative group">
                                        <Link to="/register" className="w-full sm:w-auto block relative overflow-hidden rounded-xl">
                                            <motion.div
                                                whileHover={{ scale: 1.03 }}
                                                whileTap={{ scale: 0.97 }}
                                                className="relative"
                                            >
                                                <Button size="lg" className={ax.heroBtnLg}>
                                                    Crear cuenta gratis
                                                    <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform inline-block" />
                                                </Button>
                                            </motion.div>
                                        </Link>
                                        {canShowUpgradeUI(platform) && <p className="text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">14 días de prueba gratis. Sin tarjetas.</p>}
                                    </div>
                                    <div className={ax.heroTrustBox}>
                                        <div className={ax.heroTrustIcon}>
                                            <ShieldCheck size={20} fill="currentColor" />
                                        </div>
                                        <div className="text-left">
                                            <p className={ax.heroTrustTitle}>Privacidad absoluta</p>
                                            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Datos cifrados. Sin venta de datos.</p>
                                        </div>
                                    </div>
                                </motion.div>

                                <motion.div 
                                    className="pt-8 flex flex-col sm:flex-row items-center lg:items-start gap-4"
                                    variants={{
                                        hidden: { opacity: 0 },
                                        visible: { opacity: 1 }
                                    }}
                                >
                                    <a
                                        href="https://play.google.com/store/apps/details?id=lat.contro.app"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="group flex items-center bg-black hover:bg-slate-900 text-white px-4 py-2 rounded-xl transition-all hover:scale-105 border border-slate-800 shadow-xl w-full sm:w-auto"
                                    >
                                        <svg className="h-8 w-8 mr-3" viewBox="0 0 24 24">
                                            <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5Z" fill="#00A1FF" />
                                            <path d="M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12Z" fill="#FF3A44" />
                                            <path d="M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.92 20.16,13.19L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81Z" fill="#FFCD00" />
                                            <path d="M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z" fill="#32A071" />
                                        </svg>
                                        <div className="text-left">
                                            <div className="text-[10px] font-medium uppercase tracking-wider opacity-80">Disponible en</div>
                                            <div className="text-base font-bold -mt-0.5 font-sans">Google Play</div>
                                        </div>
                                    </a>

                                    <div className="group flex items-center bg-black/40 text-white/50 px-4 py-2 rounded-xl border border-slate-800 shadow-xl relative overflow-hidden cursor-not-allowed w-full sm:w-auto">
                                        <div className={ax.badgeSoon}>Próximamente</div>
                                        <svg className="h-8 w-8 mr-3 opacity-30" viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.1 2.48-1.34.03-1.77-.79-3.29-.79-1.53 0-1.99.77-3.27.82-1.31.05-2.31-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91 1.55.03 2.7.59 3.44 1.68-3.02 1.83-2.54 5.8.54 5.92-.04.05-.07.1-.1.15-2.21 4.07 1.49 5.22-.04 5.41zM15.46 3.01c.69-.83 1.15-1.99.93-3.01-.88.04-2.02.6-2.65 1.34-.56.64-1.05 1.77-.85 2.76 1.12.1 2.02-.49 2.57-1.09z" />
                                        </svg>
                                        <div className="text-left">
                                            <div className="text-[10px] font-medium uppercase tracking-wider opacity-30">Consíguela en</div>
                                            <div className="text-base font-bold -mt-0.5 font-sans opacity-30">App Store</div>
                                        </div>
                                    </div>
                                </motion.div>
                            </motion.div>
                             {/* RIGHT SIDE: Interactive phone mockup containing the AI Sandbox */}
                            <div className="relative mx-auto w-full max-w-[340px] sm:max-w-[400px] lg:max-w-[440px] aspect-[4/5] perspective-1000 mt-8 lg:mt-0">
                                {/* Spotlight Wrapper Card */}
                                <SpotlightCard spotlightColor="rgba(16, 185, 129, 0.2)" className="w-full h-full p-[1px] rounded-[2.5rem] bg-gradient-to-b from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-900 shadow-2xl">
                                    <div className="w-full h-full bg-[#0a0c10] rounded-[2.45rem] p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between">
                                        
                                        {/* Mockup Notch */}
                                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-4 bg-black rounded-b-2xl z-20" />
                                        
                                        {/* App / WhatsApp Top Bar */}
                                        <div className="flex justify-between items-center pt-2 pb-1.5 relative z-10 border-b border-white/5">
                                            {activeDemoTab === 'ai' ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="relative">
                                                        <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center p-0.5">
                                                            <img src="/logo-transparent.png" alt="ControlaT" className="w-5 h-5 object-contain" />
                                                        </div>
                                                        <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-black" />
                                                    </div>
                                                    <div className="text-left">
                                                        <div className="flex items-center gap-1">
                                                            <span className="text-xs font-bold text-white leading-none">Asistente ControlaT</span>
                                                            <CheckCircle2 size={11} className="text-emerald-400" />
                                                        </div>
                                                        <span className="text-[9px] text-emerald-400 font-medium">
                                                            {sandboxStage === 'loading' ? 'escribiendo...' : 'en línea'}
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-1.5">
                                                    <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                                        <Zap size={12} className="text-emerald-400" />
                                                    </div>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                        {activeDemoTab === 'charts' && "Estadísticas"}
                                                        {activeDemoTab === 'couple' && "Pareja Compartida"}
                                                    </span>
                                                </div>
                                            )}
                                            <div className="flex items-center gap-1">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                                                <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-wider">Activo</span>
                                            </div>
                                        </div>

                                        <div className="flex-1 flex flex-col justify-between py-2 min-h-[300px]">
                                            <AnimatePresence mode="wait">
                                                {activeDemoTab === 'ai' && (
                                                    <motion.div
                                                        key="ai"
                                                        initial={{ opacity: 0, x: -15 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        exit={{ opacity: 0, x: 15 }}
                                                        transition={{ duration: 0.3 }}
                                                        className="flex-1 flex flex-col justify-between relative z-10"
                                                    >
                                                        {/* Chat Messages Feed */}
                                                        <div className="flex-1 flex flex-col justify-end space-y-2 px-0.5 pb-2 min-h-[180px]">
                                                            {/* Date Stamp */}
                                                            <div className="text-center my-0.5">
                                                                <span className="bg-[#182229]/90 text-[8px] font-medium text-slate-400 px-2.5 py-0.5 rounded-full border border-white/5">
                                                                    Hoy
                                                                </span>
                                                            </div>

                                                            {/* Initial Bot Greeting */}
                                                            {sandboxStage === 'idle' && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, y: 8 }}
                                                                    animate={{ opacity: 1, y: 0 }}
                                                                    className="self-start max-w-[88%] bg-[#1f2c34] text-slate-200 p-2.5 rounded-2xl rounded-tl-sm border border-white/5 shadow-md space-y-1 text-left"
                                                                >
                                                                    <p className="text-[11px] leading-relaxed text-slate-200">
                                                                        👋 ¡Hola! Soy tu <span className="font-bold text-white">Asistente ControlaT</span>.
                                                                    </p>
                                                                    <p className="text-[10px] leading-snug text-slate-300">
                                                                        Toca un ejemplo abajo para ver cómo registro tus gastos por WhatsApp en 3 segundos 👇
                                                                    </p>
                                                                    <div className="text-right">
                                                                        <span className="text-[8px] text-slate-400">12:30 p. m.</span>
                                                                    </div>
                                                                </motion.div>
                                                            )}

                                                            {/* Sent User Message Bubble */}
                                                            {(sandboxStage === 'typing' || sandboxStage === 'loading' || sandboxStage === 'success') && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, scale: 0.95, y: 5 }}
                                                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                    className="self-end max-w-[85%] bg-[#005c4b] text-white p-2.5 rounded-2xl rounded-tr-sm shadow-md space-y-1 text-left"
                                                                >
                                                                    <p className="text-[11px] font-medium leading-relaxed">
                                                                        {sandboxText}
                                                                        {sandboxStage === 'typing' && (
                                                                            <span className="inline-block w-1 h-3.5 bg-white/80 ml-1 animate-pulse" />
                                                                        )}
                                                                    </p>
                                                                    <div className="flex items-center justify-end gap-1">
                                                                        <span className="text-[8px] text-emerald-200/70">12:31 p. m.</span>
                                                                        <span className="text-[10px] text-[#53bdeb] font-black leading-none">✓✓</span>
                                                                    </div>
                                                                </motion.div>
                                                            )}

                                                            {/* Typing indicator bubble */}
                                                            {sandboxStage === 'loading' && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, y: 5 }}
                                                                    animate={{ opacity: 1, y: 0 }}
                                                                    className="self-start bg-[#1f2c34] p-2.5 rounded-2xl rounded-tl-sm border border-white/5 flex items-center gap-1.5 shadow-md"
                                                                >
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                                                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                                                                    <span className="text-[9px] text-slate-400 ml-1">Procesando...</span>
                                                                </motion.div>
                                                            )}

                                                            {/* Bot Response Confirmation Bubble */}
                                                            {sandboxStage === 'success' && sandboxResult && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, scale: 0.95, y: 8 }}
                                                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                    transition={{ type: "spring", stiffness: 300, damping: 22 }}
                                                                    className="self-start max-w-[92%] bg-[#1f2c34] text-slate-200 p-2.5 rounded-2xl rounded-tl-sm border border-emerald-500/30 shadow-lg space-y-1.5 text-left"
                                                                >
                                                                    <div className="flex items-center gap-1.5 text-emerald-400 font-bold text-[11px] pb-1 border-b border-white/10">
                                                                        <CheckCircle2 size={12} />
                                                                        <span>¡Gasto registrado con éxito!</span>
                                                                    </div>
                                                                    <div className="space-y-0.5 text-[10px] text-slate-300">
                                                                        <p><span className="text-slate-400 font-medium">💵 Monto:</span> <span className="font-bold text-white">{sandboxResult.amount}</span></p>
                                                                        <p><span className="text-slate-400 font-medium">🏷️ Categoría:</span> <span className="font-semibold text-emerald-300">{sandboxResult.icon} {sandboxResult.category}</span></p>
                                                                        <p><span className="text-slate-400 font-medium">💳 Cuenta:</span> <span className="font-semibold text-sky-300">{sandboxResult.account}</span></p>
                                                                    </div>
                                                                    <div className="pt-1 border-t border-white/5 flex items-center justify-between text-[8px] text-slate-400">
                                                                        <span className="text-emerald-400/90 font-medium">Sincronizado con Web y Android</span>
                                                                        <span>12:31 p. m.</span>
                                                                    </div>
                                                                </motion.div>
                                                            )}
                                                        </div>

                                                        {/* Quick Prompts Options */}
                                                        <div className="space-y-1 pt-1">
                                                            <p className="text-[8px] font-bold text-slate-400 text-center uppercase tracking-wider">
                                                                {sandboxStage === 'success' ? 'Prueba otro ejemplo:' : 'Toca para enviar mensaje:'}
                                                            </p>
                                                            <div className="grid grid-cols-1 gap-1">
                                                                <button
                                                                    onClick={() => runSandboxDemo("Almuerzo de S/. 35 con tarjeta BCP", "Comida & Restaurantes", "🍔", "S/. 35.00", "BCP Débito")}
                                                                    disabled={sandboxStage === 'typing' || sandboxStage === 'loading'}
                                                                    className="text-left w-full text-[10px] font-medium text-slate-200 hover:text-white px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-emerald-500/40 bg-white/[0.03] hover:bg-emerald-500/[0.08] transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none flex justify-between items-center group"
                                                                >
                                                                    <span className="truncate">🍔 Almuerzo S/. 35 BCP</span>
                                                                    <Send size={10} className="text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                                                                </button>
                                                                <button
                                                                    onClick={() => runSandboxDemo("Gasolina S/. 85.50 con Interbank", "Transporte & Auto", "🚗", "S/. 85.50", "Interbank Crédito")}
                                                                    disabled={sandboxStage === 'typing' || sandboxStage === 'loading'}
                                                                    className="text-left w-full text-[10px] font-medium text-slate-200 hover:text-white px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-emerald-500/40 bg-white/[0.03] hover:bg-emerald-500/[0.08] transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none flex justify-between items-center group"
                                                                >
                                                                    <span className="truncate">🚗 Gasolina S/. 85.50 Interbank</span>
                                                                    <Send size={10} className="text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                                                                </button>
                                                                <button
                                                                    onClick={() => runSandboxDemo("Entrada cine S/. 24 en efectivo", "Cine y Ocio", "🎬", "S/. 24.00", "Efectivo")}
                                                                    disabled={sandboxStage === 'typing' || sandboxStage === 'loading'}
                                                                    className="text-left w-full text-[10px] font-medium text-slate-200 hover:text-white px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-emerald-500/40 bg-white/[0.03] hover:bg-emerald-500/[0.08] transition-all active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none flex justify-between items-center group"
                                                                >
                                                                    <span className="truncate">🎬 Entrada cine S/. 24 Efectivo</span>
                                                                    <Send size={10} className="text-emerald-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                )}

                                                {activeDemoTab === 'charts' && (
                                                    <motion.div
                                                        key="charts"
                                                        initial={{ opacity: 0, x: -15 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        exit={{ opacity: 0, x: 15 }}
                                                        transition={{ duration: 0.3 }}
                                                        className="flex-1 flex flex-col justify-center gap-4 py-2 relative z-10"
                                                    >
                                                        <div className="text-center space-y-1">
                                                            <h4 className="text-xs font-bold text-slate-350 uppercase tracking-wider">Presupuesto Mensual</h4>
                                                            <p className="text-[10px] text-slate-500">Control visual de tus límites de gastos.</p>
                                                        </div>

                                                        <div className="relative w-28 h-28 mx-auto flex items-center justify-center my-1">
                                                            <svg className="w-full h-full transform -rotate-90">
                                                                <circle
                                                                    cx="56"
                                                                    cy="56"
                                                                    r="44"
                                                                    className="stroke-slate-800/80"
                                                                    strokeWidth="7"
                                                                    fill="transparent"
                                                                />
                                                                <motion.circle
                                                                    cx="56"
                                                                    cy="56"
                                                                    r="44"
                                                                    className="stroke-emerald-500"
                                                                    strokeWidth="7"
                                                                    fill="transparent"
                                                                    strokeDasharray="276"
                                                                    initial={{ strokeDashoffset: 276 }}
                                                                    animate={{ strokeDashoffset: 276 - (276 * 0.62) }}
                                                                    transition={{ duration: 1.2, ease: "easeOut" }}
                                                                />
                                                            </svg>
                                                            <div className="absolute text-center">
                                                                <span className="text-base font-black text-white">62%</span>
                                                                <p className="text-[8px] text-slate-500 font-bold uppercase tracking-tighter">Gastado</p>
                                                            </div>
                                                        </div>

                                                        <div className="text-center">
                                                            <span className="text-[11px] font-bold text-slate-300">S/. 1,240 / S/. 2,000</span>
                                                        </div>

                                                        <div className="w-full space-y-2 mt-1">
                                                            <div className="space-y-1">
                                                                <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                                                                    <span>🍔 Comida</span>
                                                                    <span>S/. 420 / S/. 600</span>
                                                                </div>
                                                                <div className="h-1.5 w-full bg-slate-800/80 rounded-full overflow-hidden">
                                                                    <motion.div
                                                                        className="h-full bg-emerald-500"
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: "70%" }}
                                                                        transition={{ duration: 1.0, delay: 0.1 }}
                                                                    />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1">
                                                                <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                                                                    <span>🚗 Transporte</span>
                                                                    <span>S/. 210 / S/. 350</span>
                                                                </div>
                                                                <div className="h-1.5 w-full bg-slate-800/80 rounded-full overflow-hidden">
                                                                    <motion.div
                                                                        className="h-full bg-emerald-500"
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: "60%" }}
                                                                        transition={{ duration: 1.0, delay: 0.2 }}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                )}

                                                {activeDemoTab === 'couple' && (
                                                    <motion.div
                                                        key="couple"
                                                        initial={{ opacity: 0, x: -15 }}
                                                        animate={{ opacity: 1, x: 0 }}
                                                        exit={{ opacity: 0, x: 15 }}
                                                        transition={{ duration: 0.3 }}
                                                        className="flex-1 flex flex-col justify-center gap-4 py-1 relative z-10"
                                                    >
                                                        <div className="text-center space-y-1">
                                                            <h4 className="text-xs font-bold text-slate-350 uppercase tracking-wider">Cuentas Compartidas</h4>
                                                            <p className="text-[10px] text-slate-500">Transparencia absoluta con tu pareja.</p>
                                                        </div>

                                                        {/* Avatars */}
                                                        <div className="flex justify-center items-center gap-3 py-1">
                                                            <div className="flex -space-x-1.5">
                                                                <div className="w-7 h-7 rounded-full bg-emerald-500 border border-[#0a0c10] flex items-center justify-center font-black text-white text-[10px] shadow-lg">R</div>
                                                                <div className="w-7 h-7 rounded-full bg-purple-500 border border-[#0a0c10] flex items-center justify-center font-black text-white text-[10px] shadow-lg">A</div>
                                                            </div>
                                                            <div className="h-4 w-px bg-slate-800" />
                                                            <span className="text-[9px] font-bold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-900/30">En Sincronía</span>
                                                        </div>

                                                        {/* Balance Card */}
                                                        <div className="bg-slate-900/50 border border-white/5 p-2.5 rounded-xl flex justify-between items-center">
                                                            <div className="text-left">
                                                                <p className="text-[8px] text-slate-500 font-bold uppercase">Balance Común</p>
                                                                <span className="text-xs font-black text-white">S/. 1,480.00</span>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="text-[8px] text-slate-500 font-bold uppercase">Ahorro Grupal</p>
                                                                <span className="text-[10px] font-bold text-emerald-400">+ S/. 240.00</span>
                                                            </div>
                                                        </div>

                                                        {/* Last movements */}
                                                        <div className="space-y-1.5">
                                                            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider text-left">Actividad del Mes:</p>
                                                            <div className="flex justify-between items-center bg-white/[0.01] border border-white/[0.03] p-2 rounded-xl">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-xs">🛒</span>
                                                                    <div className="text-left">
                                                                        <p className="font-bold text-slate-350 text-[10px]">Supermercado Tottus</p>
                                                                        <p className="text-[8px] text-slate-550">Por Renzo</p>
                                                                    </div>
                                                                </div>
                                                                <span className="font-bold text-slate-200 text-[11px]">- S/. 120</span>
                                                            </div>
                                                            <div className="flex justify-between items-center bg-white/[0.01] border border-white/[0.03] p-2 rounded-xl">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-xs">☕</span>
                                                                    <div className="text-left">
                                                                        <p className="font-bold text-slate-350 text-[10px]">Starbucks Cine</p>
                                                                        <p className="text-[8px] text-slate-550">Por Ana</p>
                                                                    </div>
                                                                </div>
                                                                <span className="font-bold text-slate-200 text-[11px]">- S/. 15</span>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>

                                        {/* Tab Selector Bar */}
                                        <div className="flex justify-around items-center bg-[#131620]/80 backdrop-blur border border-white/5 p-1 rounded-xl relative z-20 my-1">
                                            <button
                                                onClick={() => setActiveDemoTab('ai')}
                                                className={cn("flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg text-[8px] font-bold uppercase tracking-wider w-1/3 transition-all", activeDemoTab === 'ai' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:text-slate-350')}
                                            >
                                                <MessageSquare size={12} />
                                                <span>WhatsApp</span>
                                            </button>
                                            <button
                                                onClick={() => setActiveDemoTab('charts')}
                                                className={cn("flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg text-[8px] font-bold uppercase tracking-wider w-1/3 transition-all", activeDemoTab === 'charts' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:text-slate-350')}
                                            >
                                                <PieChart size={12} />
                                                <span>Presupuesto</span>
                                            </button>
                                            <button
                                                onClick={() => setActiveDemoTab('couple')}
                                                className={cn("flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg text-[8px] font-bold uppercase tracking-wider w-1/3 transition-all", activeDemoTab === 'couple' ? 'bg-emerald-500/10 text-emerald-400' : 'text-slate-500 hover:text-slate-350')}
                                            >
                                                <Users size={12} />
                                                <span>Pareja</span>
                                            </button>
                                        </div>

                                        {/* Home Indicator */}
                                        <div className="w-24 h-1 bg-white/20 rounded-full mx-auto pb-0.5 mt-1" />
                                    </div>
                                </SpotlightCard>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Logo Ticker - Multi-device Confidence - Ahora integrado y transparente */}
                <section className="py-10 border-y border-slate-200/50 dark:border-white/5 bg-white/20 dark:bg-black/20 backdrop-blur-md relative z-10">
                    <div className="max-w-7xl mx-auto px-6 text-center">
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-6">Disponible y sincronizado en todos tus dispositivos</p>
                        <div className="flex flex-wrap justify-center items-center gap-8 sm:gap-16 opacity-60 grayscale hover:grayscale-0 transition-all duration-500 text-slate-700 dark:text-slate-300">
                            <div className="flex items-center gap-2 hover:scale-110 transition-transform"><Smartphone size={24} /><span className="font-semibold">Android</span></div>
                            <div className="flex items-center gap-2 relative hover:scale-110 transition-transform">
                                <div className={ax.devicePill}>PRONTO</div>
                                <Apple size={24} /><span className="font-semibold">iOS</span>
                            </div>
                            <div className="flex items-center gap-2 hover:scale-110 transition-transform"><Monitor size={24} /><span className="font-semibold">Web App</span></div>
                            <div className="flex items-center gap-2 hover:scale-110 transition-transform"><Tablet size={24} /><span className="font-semibold">Tablets</span></div>
                        </div>
                    </div>
                </section>
            </div> {/* CLOSE MASTER CONTAINER */}

            {/* ── Trust Bar ─────────────────────────────────────────────────── */}
            <TrustBar />

            {/* Simplified Bento Grid Features */}
            <section className="py-24 px-6 relative bg-white dark:bg-[#050a14] overflow-hidden">
                {/* Tech Grid Backdrop inside Bento Section */}
                <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.08] dark:opacity-[0.15] bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
                
                <div className="max-w-7xl mx-auto relative z-10">
                    <motion.div 
                        className="text-center max-w-3xl mx-auto mb-16"
                        initial={{ opacity: 0, y: 25 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6, ease: "easeOut" }}
                    >
                        <h2 className="text-3xl md:text-5xl font-bold text-slate-900 dark:text-white mb-6 tracking-tight">Tu patrimonio, <span className={ax.bentoAccent}>simplificado.</span></h2>
                        <p className="text-lg text-slate-600 dark:text-slate-400">Todo lo que necesitas para gobernar tu dinero, sin la complejidad de las hojas de cálculo.</p>
                    </motion.div>

                    <motion.div 
                        className="grid grid-cols-1 md:grid-cols-3 gap-6"
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, margin: "-100px" }}
                        variants={{
                            hidden: { opacity: 0 },
                            visible: {
                                opacity: 1,
                                transition: {
                                    staggerChildren: 0.15
                                }
                            }
                        }}
                    >
                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 30 },
                                visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
                            }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(16, 185, 129, 0.15)" className="col-span-1 border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-[#0A0F1C]/40 h-full">
                                <div className="p-8 flex flex-col justify-between h-full">
                                    <div>
                                        <div className={ax.bentoZapBox}>
                                            <Zap size={24} />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Registro Ultrarrápido</h3>
                                        <p className="text-slate-600 dark:text-slate-400 text-sm">Anota tus movimientos en segundos. Clasificación inteligente sin fricciones.</p>
                                    </div>
                                </div>
                            </SpotlightCard>
                        </motion.div>

                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 30 },
                                visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
                            }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(59, 130, 246, 0.15)" className="col-span-1 border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-[#0A0F1C]/40 h-full">
                                <div className="p-8 flex flex-col justify-between h-full">
                                    <div>
                                        <div className="h-12 w-12 rounded-2xl bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-6">
                                            <PieChart size={24} />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Análisis Profundo</h3>
                                        <p className="text-slate-600 dark:text-slate-400 text-sm">Gráficos interactivos y atractivos. Descubre tus patrones de gasto al instante.</p>
                                    </div>
                                </div>
                            </SpotlightCard>
                        </motion.div>

                        <motion.div
                            variants={{
                                hidden: { opacity: 0, y: 30 },
                                visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 15 } }
                            }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(139, 92, 246, 0.15)" className="col-span-1 border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-[#0A0F1C]/40 h-full">
                                <div className="p-8 flex flex-col justify-between h-full">
                                    <div>
                                        <div className="h-12 w-12 rounded-2xl bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-6">
                                            <Coins size={24} />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Finanzas en Pareja</h3>
                                        <p className="text-slate-600 dark:text-slate-400 text-sm">Presupuestos compartidos, cuentas claras. Invita a tu pareja sin costo adicional.</p>
                                    </div>
                                </div>
                            </SpotlightCard>
                        </motion.div>
                    </motion.div>
                </div>
            </section>

            {/* ── PRÓXIMAMENTE / ROADMAP DE INNOVACIÓN ─────────────────────── */}
            <section id="upcoming-features" className="py-24 px-6 bg-slate-900 dark:bg-[#030712] relative overflow-hidden text-white border-y border-white/10">
                {/* Glowing background accents */}
                <div className="absolute top-1/4 left-[-10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[140px] pointer-events-none" />
                <div className="absolute bottom-1/4 right-[-10%] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />
                <div className="absolute inset-0 opacity-[0.04] bg-[linear-gradient(to_right,#ffffff12_1px,transparent_1px),linear-gradient(to_bottom,#ffffff12_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />

                <div className="max-w-7xl mx-auto relative z-10">
                    <motion.div 
                        className="text-center max-w-3xl mx-auto mb-16"
                        initial={{ opacity: 0, y: 25 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6 }}
                    >
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-4">
                            <Sparkles size={14} className="animate-pulse" />
                            <span>Tecnología Exclusiva</span>
                        </div>
                        <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4">
                            Las superpotencias que <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-blue-400 bg-clip-text text-transparent">hacen único a ControlaT</span>
                        </h2>
                        <p className="text-base sm:text-lg text-slate-300">
                            Herramientas de vanguardia diseñadas para que registrar tu dinero no te tome ni 3 segundos.
                        </p>
                    </motion.div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                        {/* Card 1: Widgets Nativos Android */}
                        <motion.div
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: "-100px" }}
                            transition={{ duration: 0.5, delay: 0.1 }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(59, 130, 246, 0.2)" className="h-full border border-blue-500/20 bg-slate-900/80 backdrop-blur-xl p-7 rounded-3xl flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-6">
                                        <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shadow-lg shadow-blue-500/10">
                                            <BellRing size={24} />
                                        </div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300">
                                            📱 Exclusivo App Android
                                        </span>
                                    </div>
                                    <h3 className="text-xl font-bold text-white mb-2">Widgets Nativos de Escritorio</h3>
                                    <p className="text-slate-300 text-sm leading-relaxed mb-6">
                                        Consulta tu saldo en tiempo real y registra movimientos con 1 toque desde la pantalla de inicio de tu celular sin fricción.
                                    </p>
                                </div>
                                <ul className="space-y-2.5 pt-4 border-t border-white/5 text-xs text-slate-300 font-medium">
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Acceso directo desde tu pantalla
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Balance y saldos actualizados al instante
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Registro express en menos de 2 segundos
                                    </li>
                                </ul>
                            </SpotlightCard>
                        </motion.div>

                        {/* Card 2: Asistente WhatsApp */}
                        <motion.div
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: "-100px" }}
                            transition={{ duration: 0.5, delay: 0.2 }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(16, 185, 129, 0.2)" className="h-full border border-emerald-500/20 bg-slate-900/80 backdrop-blur-xl p-7 rounded-3xl flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-6">
                                        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/10">
                                            <MessageSquare size={24} />
                                        </div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                                            🟢 En Vivo · Plan ControlaTodo
                                        </span>
                                    </div>
                                    <h3 className="text-xl font-bold text-white mb-2">Asistente de WhatsApp 24/7</h3>
                                    <p className="text-slate-300 text-sm leading-relaxed mb-6">
                                        ¿Estás en la calle o sin tiempo? Escribe <em>"gasto"</em> para registro guiado o el atajo <em>"gasto 35 almuerzo"</em>, y tu dinero se organizará automáticamente.
                                    </p>
                                </div>
                                <ul className="space-y-2.5 pt-4 border-t border-white/5 text-xs text-slate-300 font-medium">
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Registro de gastos por mensaje de texto
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Consulta de saldos y presupuestos
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Sincronización instantánea con tu cuenta
                                    </li>
                                </ul>
                            </SpotlightCard>
                        </motion.div>

                        {/* Card 3: Sincronización Google Sheets */}
                        <motion.div
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: "-100px" }}
                            transition={{ duration: 0.5, delay: 0.25 }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(16, 185, 129, 0.25)" className="h-full border border-teal-500/20 bg-slate-900/80 backdrop-blur-xl p-7 rounded-3xl flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-6">
                                        <div className="w-12 h-12 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center shadow-lg shadow-teal-500/10">
                                            <FileSpreadsheet size={24} />
                                        </div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300">
                                            📊 Tiempo Real · Pro & ControlaTodo
                                        </span>
                                    </div>
                                    <h3 className="text-xl font-bold text-white mb-2">Sincronización con Google Sheets</h3>
                                    <p className="text-slate-300 text-sm leading-relaxed mb-6">
                                        Conecta tu Google Drive y obtén una Hoja Maestra viva. Cada movimiento se actualiza al segundo con dashboards y fórmulas financieras automáticas.
                                    </p>
                                </div>
                                <ul className="space-y-2.5 pt-4 border-t border-white/5 text-xs text-slate-300 font-medium">
                                    <li className="flex items-center gap-2">
                                        <span className="text-teal-400">✓</span> Hoja viva en tu propio Google Drive
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-teal-400">✓</span> Sincronización bidireccional instantánea
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-teal-400">✓</span> Fórmulas y tableros listos para auditar
                                    </li>
                                </ul>
                            </SpotlightCard>
                        </motion.div>

                        {/* Card 4: Suite de Gestión Financiera Pro */}
                        <motion.div
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: "-100px" }}
                            transition={{ duration: 0.5, delay: 0.3 }}
                            className="h-full"
                        >
                            <SpotlightCard spotlightColor="rgba(168, 85, 247, 0.2)" className="h-full border border-purple-500/20 bg-slate-900/80 backdrop-blur-xl p-7 rounded-3xl flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between gap-2 mb-6">
                                        <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center shadow-lg shadow-purple-500/10">
                                            <Cpu size={24} />
                                        </div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300">
                                            ⚡ Gestión Pro & Auditoría
                                        </span>
                                    </div>
                                    <h3 className="text-xl font-bold text-white mb-2">Suite Financiera & Reportes</h3>
                                    <p className="text-slate-300 text-sm leading-relaxed mb-6">
                                        Gestiona presupuestos mensuales, alcancías de ahorro, calendarios de vencimientos y exporta reportes contables en PDF y Excel con un solo clic.
                                    </p>
                                </div>
                                <ul className="space-y-2.5 pt-4 border-t border-white/5 text-xs text-slate-300 font-medium">
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Presupuestos y metas ilimitadas
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Exportación a PDF, Excel y CSV
                                    </li>
                                    <li className="flex items-center gap-2">
                                        <span className="text-emerald-400">✓</span> Privacidad y seguridad bancaria garantizada
                                    </li>
                                </ul>
                            </SpotlightCard>
                        </motion.div>
                    </div>

                    {/* Banner CTA */}
                    <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 border border-emerald-500/30 rounded-3xl p-8 text-center flex flex-col sm:flex-row items-center justify-between gap-6">
                        <div className="text-left">
                            <h4 className="text-lg sm:text-xl font-bold text-white mb-1">
                                Sé de los primeros en acceder a estas funciones exclusivas
                            </h4>
                            <p className="text-xs sm:text-sm text-slate-400">
                                Inicia hoy con 14 días de prueba gratuita y desbloquea el acceso prioritario al roadmap.
                            </p>
                        </div>
                        <Link to="/register" className="shrink-0 w-full sm:w-auto">
                            <Button className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-8 py-3.5 rounded-xl shadow-lg shadow-emerald-500/20 hover:scale-105 transition-all">
                                Probar 14 días gratis
                            </Button>
                        </Link>
                    </div>
                </div>
            </section>

            {/* Testimonials */}
            <section className="py-24 px-6 bg-slate-50 dark:bg-[#02040a] relative overflow-hidden">
                {/* Tech grid mesh in background */}
                <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05] bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:32px_32px]" />
                
                <div className="max-w-7xl mx-auto relative z-10">
                    <motion.div 
                        className="text-center mb-12"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6 }}
                    >
                        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">Lo que dicen nuestros usuarios</h2>
                        <p className="text-slate-600 dark:text-slate-400">Personas reales tomando el control real de su dinero.</p>
                    </motion.div>

                    <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 sm:gap-8 mt-8">
                        {/* Botón Izquierdo (Oculto en móvil) */}
                        <button
                            onClick={() => setActiveTestimonial((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
                            className="hidden sm:flex w-12 h-12 rounded-full border border-slate-200 dark:border-white/5 bg-white dark:bg-slate-900/60 items-center justify-center text-slate-600 dark:text-slate-400 hover:text-emerald-500 dark:hover:text-emerald-400 hover:border-emerald-500/30 transition-all hover:scale-105 active:scale-95 shrink-0 shadow-md"
                        >
                            <ChevronLeft size={24} />
                        </button>

                        {/* Testimonial Active Display with Slide Animate */}
                        <div className="flex-1 min-h-[260px] flex items-stretch">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={activeTestimonial}
                                    initial={{ opacity: 0, y: 15 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -15 }}
                                    transition={{ duration: 0.25 }}
                                    className="w-full flex"
                                >
                                    <SpotlightCard 
                                        spotlightColor={TESTIMONIALS[activeTestimonial].color} 
                                        className="p-8 sm:p-10 border border-slate-200/60 dark:border-white/5 bg-white dark:bg-slate-900/60 shadow-xl rounded-[2.5rem] flex flex-col justify-between w-full"
                                    >
                                        <div className="space-y-5">
                                            <div className="flex text-amber-400">
                                                {[...Array(TESTIMONIALS[activeTestimonial].stars)].map((_, i) => (
                                                    <Star key={i} size={18} className="fill-current" />
                                                ))}
                                            </div>
                                            <p className="text-slate-700 dark:text-slate-200 text-sm sm:text-base md:text-lg font-medium leading-relaxed italic text-left">
                                                "{TESTIMONIALS[activeTestimonial].text}"
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-4 pt-6 border-t border-slate-100 dark:border-white/5 mt-6">
                                            <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center font-black text-emerald-500 text-xs shrink-0">
                                                {TESTIMONIALS[activeTestimonial].initials}
                                            </div>
                                            <div className="text-left">
                                                <h4 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                                                    {TESTIMONIALS[activeTestimonial].name}
                                                </h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                                    {TESTIMONIALS[activeTestimonial].role}
                                                </p>
                                            </div>
                                        </div>
                                    </SpotlightCard>
                                </motion.div>
                            </AnimatePresence>
                        </div>

                        {/* Botón Derecho (Oculto en móvil) */}
                        <button
                            onClick={() => setActiveTestimonial((prev) => (prev + 1) % TESTIMONIALS.length)}
                            className="hidden sm:flex w-12 h-12 rounded-full border border-slate-200 dark:border-white/5 bg-white dark:bg-slate-900/60 items-center justify-center text-slate-600 dark:text-slate-400 hover:text-emerald-500 dark:hover:text-emerald-400 hover:border-emerald-500/30 transition-all hover:scale-105 active:scale-95 shrink-0 shadow-md"
                        >
                            <ChevronRight size={24} />
                        </button>
                    </div>

                    {/* Mobile Controls & Indicator Dots */}
                    <div className="flex flex-col items-center justify-center gap-5 mt-8 relative z-10">
                        {/* Dot Indicators */}
                        <div className="flex items-center gap-1.5">
                            {TESTIMONIALS.map((t, idx) => (
                                <button
                                    key={t.id}
                                    onClick={() => setActiveTestimonial(idx)}
                                    className="p-1 focus:outline-none"
                                >
                                    <motion.div
                                        animate={{
                                            width: idx === activeTestimonial ? 20 : 6,
                                            backgroundColor: idx === activeTestimonial ? "rgba(16, 185, 129, 1)" : "rgba(120, 120, 120, 0.3)"
                                        }}
                                        className="h-1.5 rounded-full"
                                        transition={{ type: "spring", stiffness: 300, damping: 25 }}
                                    />
                                </button>
                            ))}
                        </div>

                        {/* Mobile arrow controls */}
                        <div className="flex sm:hidden items-center gap-4">
                            <button
                                onClick={() => setActiveTestimonial((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
                                className="w-10 h-10 rounded-full border border-slate-200/80 dark:border-white/5 bg-white dark:bg-slate-900/60 flex items-center justify-center text-slate-600 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                            >
                                <ChevronLeft size={18} />
                            </button>
                            <button
                                onClick={() => setActiveTestimonial((prev) => (prev + 1) % TESTIMONIALS.length)}
                                className="w-10 h-10 rounded-full border border-slate-200/80 dark:border-white/5 bg-white dark:bg-slate-900/60 flex items-center justify-center text-slate-600 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ Section */}
            <section id="faq" className="py-24 px-6 bg-white dark:bg-[#050a14] border-t border-slate-100 dark:border-white/5">
                <div className="max-w-3xl mx-auto">
                    <motion.div 
                        className="text-center mb-16"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6 }}
                    >
                        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">Preguntas Frecuentes</h2>
                        <p className="text-slate-600 dark:text-slate-400">Todo lo que necesitas saber antes de empezar a controlar tu dinero.</p>
                    </motion.div>

                    <motion.div 
                        className="space-y-4"
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, margin: "-100px" }}
                        variants={{
                            hidden: {},
                            visible: {
                                transition: {
                                    staggerChildren: 0.1
                                }
                            }
                        }}
                    >
                        <motion.div variants={{ hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0 } }}>
                            <FaqItem 
                                question="¿Cómo funcionan los 14 días de prueba gratis?"
                                answer="Al registrarte desde la página web o la app, se te activarán automáticamente 14 días de acceso al Plan Pro de ControlaT. No te pediremos tarjeta de crédito para iniciar la prueba. Si decides no continuar, tu cuenta pasará tranquilamente al plan gratuito básico."
                                faqChevron={ax.faqChevron}
                            />
                        </motion.div>

                        <motion.div variants={{ hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0 } }}>
                            <FaqItem 
                                question="¿Puedo unir la cuenta con mi pareja?"
                                answer="¡Sí! Esa es nuestra función estrella. Con una sola suscripción Plus, puedes enviar una invitación a tu pareja. Ambos tendrán la aplicación en sus celulares y verán el presupuesto y los gastos compartidos actualizarse en tiempo real. ¡Solo paga uno!"
                                faqChevron={ax.faqChevron}
                            />
                        </motion.div>

                        <motion.div variants={{ hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0 } }}>
                            <FaqItem 
                                question="¿Es seguro poner mis finanzas aquí?"
                                answer="Absolutamente. No nos conectamos a tu cuenta bancaria ni pedimos tus contraseñas del banco. Funciona como un registro manual e inteligente ultra-rápido. Además, usamos encriptación estándar de la industria (AES-256) para que solo tú puedas ver tu información financiera."
                                faqChevron={ax.faqChevron}
                            />
                        </motion.div>

                        <motion.div variants={{ hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0 } }}>
                            <FaqItem 
                                question="¿Está disponible en IOS (iPhone)?"
                                answer="Actualmente tenemos aplicación nativa para Android en Google Play, y una Aplicación Web muy potente. Si usas iPhone, puedes registrarte desde esta misma página web y añadir ControlaT a tu pantalla de inicio como una aplicación (PWA), ¡funciona igual de rápido y fluido! La app nativa para App Store llega muy pronto."
                                faqChevron={ax.faqChevron}
                            />
                        </motion.div>
                    </motion.div>
                </div>
            </section>

            {/* Sales Assistant Flow */}
            {canShowUpgradeUI(platform) && !isPWA && <SalesAssistant />}

            {/* Offline Entry Form for App Shortcuts */}
            <OfflineShortcutModal
                isOpen={offlineModalOpen}
                onClose={() => {
                    setOfflineModalOpen(false)
                    // Clean URL parameter so it doesn't re-trigger
                    navigate('/', { replace: true })
                }}
                defaultType={offlineActionType}
            />

            {/* Footer */}
            <Footer />
        </div>
    )
}

// CheckIcon removed as it's no longer used in Landing


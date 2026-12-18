import React from 'react'
import { Check, X, Sparkles, Zap, Star } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useIsPWA } from '../hooks/useIsPWA'
import { useFoundersClub } from '../hooks/useFoundersClub'
import { FOUNDERS_CLUB } from '../config/foundersClub'

export default function Plans() {

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white font-sans">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">

                {/* Header */}
                <div className="text-center mb-16">
                    <h1 className="text-4xl md:text-6xl font-extrabold mb-6 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-400">
                        Invierte en tu tranquilidad
                    </h1>
                    <p className="text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
                        Elige el plan que mejor se adapte a tus metas financieras.
                        Sin contratos forzosos.
                    </p>
                </div>

                {/* CAMOUFLAGE: Hide Prices in Android App to avoid 30% Google Tax */}
                <PricingContent />

                <div className="text-center mt-12 text-xs text-slate-600 font-mono">
                    ✅ v0.2.2 (SPANISH STANDARD) - {new Date().toLocaleDateString()}
                </div>
            </div>
        </div>
    )
}

function PricingContent() {
    const isPWA = useIsPWA()
    const navigate = useNavigate()
    const { user } = useAuth()
    const { isFoundersOfferActive } = useFoundersClub()
    const monthlyPrice = isFoundersOfferActive ? FOUNDERS_CLUB.FOUNDER_PRICE_MONTHLY : FOUNDERS_CLUB.REGULAR_PRICE_MONTHLY

    const handleGetStarted = () => {
        if (!user) {
            navigate('/register')
        } else {
            navigate('/vista-general')
        }
    }

    // 🕵️‍♂️ CAMOUFLAGE MODE (Netflix Style)
    if (isPWA) {
        return (
            <div className="max-w-md mx-auto text-center px-6">
                <div className="mb-8 relative inline-block">
                    <div className="absolute inset-0 bg-purple-500 blur-xl opacity-20 rounded-full"></div>
                    <Star size={40} className="relative z-10 text-purple-400 mx-auto" fill="currentColor" />
                </div>

                <h2 className="text-xl font-medium text-white mb-3">
                    Actualiza tu plan
                </h2>

                <p className="text-slate-400 text-sm leading-relaxed mb-8">
                    La suscripción a ControlaT se gestiona directamente en nuestro sitio web para garantizar el mejor precio y seguridad.
                </p>

                <div className="bg-slate-800/50 rounded-xl p-4 mb-6 border border-white/5">
                    <p className="text-xs text-slate-500">
                        Ve a <span className="text-white font-mono">controla-t.vercel.app</span> en tu navegador.
                    </p>
                </div>
            </div>
        )
    }

    return (
        /* Pricing Grid */
        <div className="grid md:grid-cols-3 gap-8 max-w-7xl mx-auto items-stretch">

            {/* FREE Plan */}
            <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl p-8 border border-white/10 flex flex-col hover:border-white/20 transition-all duration-300">
                <div className="mb-8">
                    <h3 className="text-xl font-bold text-slate-200 mb-2">Básico</h3>
                    <div className="flex items-baseline gap-1 my-4">
                        <span className="text-4xl font-bold">S/ 0</span>
                        <span className="text-slate-400">/siempre</span>
                    </div>
                    <p className="text-slate-400 text-sm">Para empezar a tomar control sin costo.</p>
                </div>

                <button onClick={handleGetStarted} className="w-full py-3 px-6 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold transition-all mb-8">
                    Comenzar Gratis
                </button>

                <div className="space-y-4 flex-1">
                    <Feature icon={<Check size={18} />} text="Registro manual de gastos" />
                    <Feature icon={<Check size={18} />} text="Categorías personalizadas" />
                    <Feature icon={<Check size={18} />} text="1 Usuario" />
                    <Feature icon={<Check size={18} />} text="Modo Oscuro" />
                    <Feature icon={<X size={18} />} text="Sin Inteligencia Artificial" disabled />
                    <Feature icon={<X size={18} />} text="Sin Proyecciones" disabled />
                    <Feature icon={<X size={18} />} text="Sin Widgets de Acceso Rápido" disabled />
                </div>
            </div>

            {/* MONTHLY Plan */}
            <div className="bg-slate-800/80 backdrop-blur-xl rounded-3xl p-8 border border-purple-500/30 flex flex-col relative hover:transform hover:-translate-y-1 transition-all duration-300">
                <div className="mb-8">
                    <h3 className="text-xl font-bold text-purple-300 mb-2 flex items-center gap-2">
                        <Zap size={20} className="fill-purple-300" /> Mensual
                    </h3>
                    <div className="flex items-baseline gap-1 my-4">
                        <span className="text-4xl font-bold">{monthlyPrice}</span>
                        <span className="text-slate-400">/mes</span>
                    </div>
                    <p className="text-slate-400 text-sm">Flexibilidad total. Cancela cuando quieras.</p>
                </div>

                <a
                    href={`https://wa.me/51977908954?text=${encodeURIComponent(`Hola! 👋 Quiero el Plan Mensual (${monthlyPrice}).`)}`}
                    target="_blank" rel="noreferrer"
                    className="w-full"
                >
                    <button className="w-full py-3 px-6 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold transition-all mb-8 shadow-lg shadow-purple-900/20">
                        Elegir Mensual
                    </button>
                </a>

                <div className="space-y-4 flex-1">
                    <div className="text-xs font-bold text-purple-400 tracking-wider uppercase mb-2">TODO LO DEL PLAN BÁSICO, MÁS:</div>
                    <Feature icon={<Check size={18} className="text-purple-400" />} text="Análisis Inteligente (IA)" />
                    <Feature icon={<Check size={18} className="text-purple-400" />} text="Presupuestos y Metas Ilimitadas" />
                    <Feature icon={<Check size={18} className="text-purple-400" />} text="Widgets de Acceso Rápido (Android)" />
                    <Feature icon={<Check size={18} className="text-purple-400" />} text="Cuenta Mancomunada (2 usuarios)" />
                    <Feature icon={<Check size={18} className="text-purple-400" />} text="Reportes PDF & Excel" />
                    <Feature icon={<Check size={18} className="text-purple-400" />} text="Soporte Prioritario" />
                </div>
            </div>

            {/* ANNUAL Plan (Highlighted) */}
            <div className="bg-gradient-to-b from-purple-900/90 to-slate-900/90 backdrop-blur-xl rounded-3xl p-8 border-2 border-yellow-400/80 flex flex-col relative transform scale-105 shadow-2xl shadow-purple-900/50 z-10">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-yellow-400 text-slate-900 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wide">
                    Mejor Oferta
                </div>

                <div className="mb-8">
                    <h3 className="text-xl font-bold text-yellow-400 mb-2 flex items-center gap-2">
                        <Sparkles size={20} className="fill-yellow-400" /> Anual
                    </h3>
                    <div className="flex items-baseline gap-1 my-4">
                        <span className="text-5xl font-extrabold text-white">S/ 5.80</span>
                        <span className="text-slate-300">/mes</span>
                    </div>
                    <div className="text-sm font-medium text-green-400 bg-green-400/10 inline-block px-2 py-1 rounded-lg">
                        Ahorra 50% vs mensual
                    </div>
                    <p className="text-slate-400 text-xs mt-3">
                        Precio anual: S/ 69.90
                    </p>
                </div>

                <a
                    href={`https://wa.me/51977908954?text=${encodeURIComponent('Hola! 👋 Quiero aprovechar la oferta del Plan Anual (S/ 69.90).')}`}
                    target="_blank" rel="noreferrer"
                    className="w-full"
                >
                    <button className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-300 hover:to-orange-400 text-slate-900 font-bold transition-all mb-8 shadow-xl">
                        Obtener Oferta Anual 🚀
                    </button>
                </a>

                <div className="space-y-4 flex-1">
                    <div className="text-xs font-bold text-yellow-500 tracking-wider uppercase mb-2">TODO LO DEL PLAN MENSUAL:</div>
                    <Feature icon={<Check size={18} className="text-yellow-400" />} text="Análisis Inteligente (IA)" />
                    <Feature icon={<Check size={18} className="text-yellow-400" />} text="Presupuestos y Metas Ilimitadas" />
                    <Feature icon={<Check size={18} className="text-yellow-400" />} text="Widgets de Acceso Rápido (Android)" />
                    <Feature icon={<Check size={18} className="text-yellow-400" />} text="Cuenta Mancomunada (2 usuarios)" />
                    <Feature icon={<Check size={18} className="text-yellow-400" />} text="Reportes PDF & Excel" />
                    <Feature icon={<Check size={18} className="text-yellow-400" />} text="Soporte Prioritario" />
                </div>
            </div>

        </div>
    )
}



function Feature({ icon, text, disabled = false }: { icon: React.ReactNode; text: string; disabled?: boolean }) {
    return (
        <div className={`flex items-start gap-3 ${disabled ? 'opacity-40' : ''}`}>
            <div className={`flex-shrink-0 mt-1 ${disabled ? 'text-slate-500' : ''}`}>
                {icon}
            </div>
            <span className={`text-sm ${disabled ? 'text-slate-500' : 'text-slate-200'}`}>{text}</span>
        </div>
    )
}

import { motion } from 'framer-motion'
import { Egg, Crown, Sparkles, Zap, Heart, TrendingUp, Skull } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'

interface FinancialAvatarProps {
    savingsRate: number // 0 to 100
    level: number
    monthlySavings: number
}

// Avatar Stages
const STAGES = [
    { minLevel: 0, name: 'Huevo Financiero', icon: Egg, color: 'text-slate-400', bg: 'bg-slate-100', quote: 'Aun estoy incubando...' },
    { minLevel: 2, name: 'Bebé Ahorrador', icon: Heart, color: 'text-pink-500', bg: 'bg-pink-100', quote: '¡Necesito monedas para crecer!' },
    { minLevel: 5, name: 'Guardián del Saldo', icon: Shield, color: 'text-blue-500', bg: 'bg-blue-100', quote: 'Protejo tus activos.' },
    { minLevel: 10, name: 'Titán de Inversión', icon: TrendingUp, color: 'text-purple-500', bg: 'bg-purple-100', quote: 'El interés compuesto es mi fuerza.' },
    { minLevel: 20, name: 'Dragón Dorado', icon: Crown, color: 'text-yellow-500', bg: 'bg-yellow-100', quote: 'Nadamos en abundancia.' }
]

function Shield(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
    )
}

export function FinancialAvatar({ savingsRate, level, monthlySavings }: FinancialAvatarProps) {
    const { format: formatMoney } = useCurrency()

    // Determine Stage
    const currentStage = STAGES.slice().reverse().find(s => level >= s.minLevel) || STAGES[0]

    // Determine Mood based on Savings Rate (Last 30 days efficiency)
    const getMood = () => {
        if (savingsRate < 0) return { icon: Skull, color: 'text-red-500', animate: { rotate: [0, 10, -10, 0] }, label: 'En Peligro' }
        if (savingsRate < 20) return { icon: Zap, color: 'text-yellow-500', animate: { scale: [1, 1.1, 1] }, label: 'Hambriento' }
        return { icon: Sparkles, color: 'text-amber-400', animate: { rotate: [0, 360], scale: [1, 1.2, 1] }, label: 'Feliz' }
    }

    const mood = getMood()
    const Icon = currentStage.icon
    const MoodIcon = mood.icon

    return (
        <div className="relative w-full aspect-square max-w-[300px] mx-auto">
            {/* Background Glow */}
            <div className={`absolute inset-0 rounded-full blur-3xl opacity-20 ${currentStage.bg.replace('bg-', 'bg-')}`}></div>

            <motion.div
                className="relative z-10 flex flex-col items-center justify-center h-full text-center space-y-4"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring' }}
            >
                {/* Avatar Icon */}
                <div className={`relative w-32 h-32 rounded-full ${currentStage.bg} flex items-center justify-center shadow-2xl border-4 border-white dark:border-slate-800`}>
                    <motion.div
                        animate={mood.animate}
                        transition={{ duration: 3, repeat: Infinity, repeatType: "reverse" }}
                    >
                        <Icon size={64} className={currentStage.color} />
                    </motion.div>

                    {/* Status Badge */}
                    <div className="absolute -bottom-2 px-3 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-1.5 text-xs font-bold">
                        <MoodIcon size={12} className={mood.color} />
                        <span className="text-slate-700 dark:text-slate-300">{mood.label}</span>
                    </div>
                </div>

                {/* Text Info */}
                <div className="space-y-1">
                    <h3 className={`text-2xl font-black ${currentStage.color} drop-shadow-sm`}>
                        {currentStage.name}
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 text-sm italic font-medium">
                        "{currentStage.quote}"
                    </p>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-4 w-full px-4 mt-2">
                    <div className="bg-white/50 dark:bg-slate-800/50 p-2 rounded-xl backdrop-blur-sm border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Ahorro Mensual</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{formatMoney(monthlySavings)}</p>
                    </div>
                    <div className="bg-white/50 dark:bg-slate-800/50 p-2 rounded-xl backdrop-blur-sm border border-slate-100 dark:border-slate-700">
                        <p className="text-[10px] uppercase text-slate-400 font-bold tracking-wider">Tasa Ahorro</p>
                        <p className={`text-sm font-bold ${savingsRate >= 20 ? 'text-green-500' : savingsRate > 0 ? 'text-yellow-500' : 'text-red-500'}`}>
                            {savingsRate.toFixed(1)}%
                        </p>
                    </div>
                </div>
            </motion.div>
        </div>
    )
}

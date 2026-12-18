import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
    PiggyBank, Receipt, Zap, Trophy, Calendar, Crown, Rocket, Flame, Target, Clock, Lock, Share2
} from 'lucide-react'

import { motion, AnimatePresence } from 'framer-motion'
import confetti from 'canvas-confetti'
import { toast } from 'react-hot-toast'
import { useTransactions } from '../hooks/useTransactions'
import { useCurrency } from '../context/CurrencyContext'
import { useAuth } from '../context/AuthContext'
import { FinancialAvatar } from '../components/gamification/FinancialAvatar'
import { TheVault } from '../components/gamification/TheVault'
import { DailyQuests } from '../components/gamification/DailyQuests'
import { useGamification } from '../features/gamification/context/GamificationContext'
import { DAILY_MISSIONS } from '../features/gamification/missions'
import { useWorld } from '../context/WorldContext'
import { isIOS } from '../utils/device'
import { ScreenHeader } from '../ui-next/components/ScreenHeader'
import { AchievementShareModal } from '../components/gamification/AchievementShareModal'

type AchievementsVariant = 'default' | 'next'

// --- NEW DEFINITIONS ---
type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

interface AchievementDef {
    id: string
    title: string
    desc: string
    icon: any
    target: number
    xp: number
    rarity: Rarity
    secret?: boolean
    condition: (stats: any) => number
}

// --- STATS HELPER ---
const calculateStats = (transactions: any[], rates: Record<string, number>, userCurrency: string) => {
    const txCount = transactions.length

    // CRITICAL FIX: Use convertAmount for accurate multi-currency totals
    const income = transactions
        .filter(t => t.type === 'income')
        .reduce((acc, curr) => {
            const txCurrency = curr.currency || 'PEN'
            const fromRate = rates[txCurrency] || 1
            const toRate = rates[userCurrency] || 1
            const amountInUSD = Number(curr.amount) / fromRate
            const convertedAmount = amountInUSD * toRate
            return acc + convertedAmount
        }, 0)

    const expense = transactions
        .filter(t => t.type === 'expense')
        .reduce((acc, curr) => {
            const txCurrency = curr.currency || 'PEN'
            const fromRate = rates[txCurrency] || 1
            const toRate = rates[userCurrency] || 1
            const amountInUSD = Number(curr.amount) / fromRate
            const convertedAmount = amountInUSD * toRate
            return acc + convertedAmount
        }, 0)

    const savings = income - expense
    const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0

    // Streaks
    const dates = transactions.map(t => t.date)
    const uniqueDates = [...new Set(dates)]
    const daysActive = uniqueDates.length

    const maxTx = Math.max(...transactions.map(t => Number(t.amount)), 0)

    // Categories used
    const categoriesUsed = new Set(transactions.map(t => t.category_id)).size

    // Time based checks (for Night Owl)
    const nightOwlTx = transactions.filter(t => {
        const h = new Date(t.created_at).getHours()
        return h >= 2 && h <= 4
    }).length

    return { txCount, income, expense, savings, savingsRate, daysActive, maxTx, categoriesUsed, nightOwlTx }
}

const RARITY_STYLES = {
    common: { border: 'border-slate-200 dark:border-slate-700', bg: 'bg-white dark:bg-slate-800/80', text: 'text-slate-500', icon: 'bg-gradient-to-br from-slate-200 to-slate-300 text-slate-600 shadow-sm' },
    rare: { border: 'border-blue-200/50 dark:border-blue-800/50', bg: 'bg-gradient-to-br from-white to-blue-50/50 dark:from-slate-800/80 dark:to-blue-900/20', text: 'text-blue-600 dark:text-blue-400', icon: 'bg-gradient-to-br from-blue-400 to-blue-600 text-white shadow-blue-500/30 shadow-md' },
    epic: { border: 'border-purple-200/50 dark:border-purple-800/50', bg: 'bg-gradient-to-br from-white to-purple-50/50 dark:from-slate-800/80 dark:to-purple-900/20', text: 'text-purple-600 dark:text-purple-400', icon: 'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-purple-500/30 shadow-md' },
    legendary: { border: 'border-amber-300/50 dark:border-amber-700/50', bg: 'bg-gradient-to-br from-amber-50/50 via-white to-orange-50/50 dark:from-amber-950/30 dark:via-slate-800/80 dark:to-orange-950/30', text: 'text-amber-600 dark:text-amber-400', icon: 'bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 text-white shadow-amber-500/40 shadow-lg', glow: true }
}

export default function Achievements({ variant = 'default' }: { variant?: AchievementsVariant }) {
    const isNext = variant === 'next'
    const queryClient = useQueryClient()
    const { user: authUser } = useAuth()
    const { mode } = useWorld()
    const { gameState } = useGamification()
    const { data: transactions = [] } = useTransactions({ limit: 2000, world: mode })
    const { format: formatMoney, rates, currency: userCurrency } = useCurrency()
    const [activeTab, setActiveTab] = useState<'achievements' | 'vault'>('achievements')
    const [selectedShareAchievement, setSelectedShareAchievement] = useState<any | null>(null)

    // Lista de transacciones alimenta XP/logros; useTransactions ya tiene refetchOnWindowFocus: false
    useEffect(() => {
        const run = () => {
            if (typeof document !== 'undefined' && isIOS() && document.visibilityState === 'hidden') return
            queryClient.invalidateQueries({ queryKey: ['transactions'] })
        }
        if (isIOS()) {
            const t = setTimeout(run, 400)
            return () => clearTimeout(t)
        }
        if (typeof requestIdleCallback !== 'undefined') {
            const id = requestIdleCallback(run, { timeout: 2500 })
            return () => cancelIdleCallback(id)
        }
        const t = setTimeout(run, 0)
        return () => clearTimeout(t)
    }, [queryClient])

    useEffect(() => {
        if (!isIOS()) return
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            queryClient.invalidateQueries({ queryKey: ['transactions'] })
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [queryClient])

    // Dynamic filtering for Joint Mode (Start from 0)
    const filteredTransactions = mode === 'joint'
        ? transactions.filter(t => t.world === 'joint')
        : transactions.filter(t => t.user_id === authUser?.id)

    // --- ACHIEVEMENTS LIST (GOD MODE) ---
    const ACHIEVEMENTS: AchievementDef[] = [
        // COMMON
        { id: 'first_blood', title: 'Primer Paso', desc: 'Registra tu primera transacción.', icon: Receipt, target: 1, xp: 50, rarity: 'common', condition: s => s.txCount },
        { id: 'saver_novice', title: 'Ahorrador Novato', desc: 'Logra un saldo positivo.', icon: PiggyBank, target: 1, xp: 100, rarity: 'common', condition: s => s.savings > 0 ? 1 : 0 },

        // RARE
        { id: 'habit_builder', title: 'Hábito Nivel 1', desc: 'Registra 50 transacciones.', icon: Zap, target: 50, xp: 250, rarity: 'rare', condition: s => s.txCount },
        { id: 'category_explorer', title: 'Explorador', desc: 'Usa 5 categorías diferentes.', icon: Target, target: 5, xp: 200, rarity: 'rare', condition: s => s.categoriesUsed },
        { id: 'week_active', title: 'Semana Activa', desc: 'Usa la app 7 días distintos.', icon: Calendar, target: 7, xp: 200, rarity: 'rare', condition: s => s.daysActive },

        // EPIC
        { id: 'master_saver', title: 'Maestro del Ahorro', desc: `Ahorra más de ${formatMoney(5000)}`, icon: Trophy, target: 5000, xp: 1000, rarity: 'epic', condition: s => s.savings },
        { id: 'big_spender', title: 'Big Spender', desc: `Gasta más de ${formatMoney(1000)} en una sola vez.`, icon: Rocket, target: 1000, xp: 800, rarity: 'epic', secret: true, condition: s => s.maxTx },
        { id: 'streak_master', title: 'Racha Imparable', desc: 'Registra 100 transacciones.', icon: Flame, target: 100, xp: 1500, rarity: 'epic', condition: s => s.txCount },

        // LEGENDARY
        { id: 'wealth_tycoon', title: 'Magnate', desc: `Acumula ${formatMoney(50000)} en ahorros.`, icon: Crown, target: 50000, xp: 5000, rarity: 'legendary', condition: s => s.savings },
        { id: 'night_owl', title: 'Noctámbulo', desc: 'Registra un gasto a las 3 AM.', icon: Clock, target: 1, xp: 2000, rarity: 'legendary', secret: true, condition: s => s.nightOwlTx },
    ]

    const stats = calculateStats(filteredTransactions, rates, userCurrency)

    // VAULT STATE
    const [unlockedItems, setUnlockedItems] = useState<string[]>(() => {
        return JSON.parse(localStorage.getItem('controlat_vault_items') || '[]')
    })

    const [spentAP, setSpentAP] = useState(() => Number(localStorage.getItem('controlat_spent_ap') || 0))

    // Calculate Progress
    const progressMap = ACHIEVEMENTS.reduce((acc, a) => {
        acc[a.id] = Math.min(a.condition(stats), a.target)
        return acc
    }, {} as Record<string, number>)

    const achievementsXP = ACHIEVEMENTS.reduce((acc, a) => {
        if (progressMap[a.id] >= a.target) return acc + a.xp
        return acc
    }, 0)

    // Unify XP (Achievements + Daily Missions)
    const claimedMissionsXP = (gameState.claimedMissions || []).reduce((acc: number, mid: string) => {
        const mission = DAILY_MISSIONS.find(m => m.id === mid)
        return acc + (mission?.xp || 0)
    }, 0)

    const totalXPCheck = achievementsXP + claimedMissionsXP
    const availableAP = totalXPCheck - spentAP

    // Level Logic (Exponential)
    const getLevel = (xp: number) => {
        // Level 1: 0-200
        // Level 2: 200-600
        // Level N: 200 * N^1.5 approx
        let level = 1
        while (xp >= (Math.pow(level, 2) * 200)) {
            level++
        }
        return level
    }

    const currentLevel = getLevel(totalXPCheck)
    const nextLevelXP = Math.pow(currentLevel, 2) * 200
    const prevLevelXP = Math.pow(currentLevel - 1, 2) * 200
    const levelProgress = ((totalXPCheck - prevLevelXP) / (nextLevelXP - prevLevelXP)) * 100

    // --- HANDLERS ---
    const handlePurchase = (cost: number) => {
        const newSpent = spentAP + cost
        setSpentAP(newSpent)
        localStorage.setItem('controlat_spent_ap', newSpent.toString())
    }

    const handleUnlock = (itemId: string, type: 'theme' | 'icon' | 'buy') => {
        if (type === 'buy') {
            // Find item cost (hacky look up from Vault child known items or pass full item)
            // Ideally TheVault component handles the logic. 
            // Let's assume TheVault passes us `cost` via onPurchase, and here we handle UNLOCKING.
            // But wait, the child calls `onEquip(id, 'buy')` to trigger purchase flow.

            // Simplification: We need the item price here. 
            // This is getting complex for a detailed refactor. 
            // Let's just update TheVault to handle 'buy' internally or pass the item.
            // Re-reading TheVault.tsx: it calls onEquip(id, 'buy') if locked.
            // We need to find the item in a shared list. 
            // To keep code clean, lets just map ID to price here for the minimal set
            const prices: Record<string, number> = {
                'theme_cyberpunk': 500,
                'theme_gold': 1000,
                'icon_neon': 300,
                'icon_black': 300
            }
            const price = prices[itemId] || 9999

            if (availableAP >= price) {
                handlePurchase(price)
                const newUnlocked = [...unlockedItems, itemId]
                setUnlockedItems(newUnlocked)
                localStorage.setItem('controlat_vault_items', JSON.stringify(newUnlocked))
                toast.success('¡Artículo desbloqueado!')
                confetti({
                    particleCount: 100,
                    spread: 70,
                    origin: { y: 0.6 }
                })
            }
        } else {
            // Equip logic
            toast.success(`Equipado: ${itemId}`)
            // In a real app, this would save to User Profile -> theme
        }
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-24 p-4 sm:p-6">
            {isNext && (
                <ScreenHeader
                    title="Logros y niveles"
                    subtitle="XP, recompensas y bóveda de personalización."
                    showBack
                    icon={<Trophy size={22} strokeWidth={2.25} />}
                />
            )}

            {/* Tu progreso: nivel, XP, avatar y pestañas */}
            <div className="relative rounded-[2.5rem] overflow-hidden border border-white/40 dark:border-white/10 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-fuchsia-500/10 dark:from-indigo-500/20 dark:via-purple-500/20 dark:to-fuchsia-500/20 backdrop-blur-xl p-8 sm:p-10 shadow-2xl">
                {/* Decorative background blur blobs */}
                <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/20 dark:bg-indigo-500/30 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-72 h-72 bg-fuchsia-500/20 dark:bg-fuchsia-500/30 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2 pointer-events-none" />
                
                <div className="relative z-10 flex flex-col lg:flex-row gap-10 items-center justify-between">
                    {/* Left: XP & Level */}
                    <div className="flex-1 text-center lg:text-left w-full flex flex-col justify-center">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/60 dark:bg-black/30 border border-white/60 dark:border-white/10 shadow-sm backdrop-blur-md self-center lg:self-start mb-4">
                            <Trophy size={16} className="text-indigo-600 dark:text-indigo-400" />
                            <span className="text-xs font-black text-indigo-950 dark:text-indigo-200 uppercase tracking-[0.2em]">Tu Progreso</span>
                        </div>
                        <h1 className="text-5xl sm:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-br from-indigo-800 to-purple-600 dark:from-indigo-300 dark:to-purple-300 tracking-tighter mb-4 drop-shadow-sm">
                            Nivel {currentLevel}
                        </h1>
                        <p className="text-slate-600 dark:text-slate-300 font-bold text-sm sm:text-base mb-6">
                            {Math.floor(totalXPCheck)} XP totales · <span className="text-amber-600 dark:text-amber-400 font-black px-3 py-1 bg-amber-100/50 dark:bg-amber-900/40 rounded-lg border border-amber-200/50 dark:border-amber-800/50 shadow-sm">{Math.floor(availableAP)} AP disponibles</span>
                        </p>
                        <div className="w-full max-w-md mx-auto lg:mx-0 h-5 bg-white/60 dark:bg-black/40 rounded-full overflow-hidden p-1 shadow-inner border border-black/5 dark:border-white/5 relative">
                            <div className="absolute inset-0 bg-slate-200/50 dark:bg-slate-700/50 rounded-full" />
                            <motion.div
                                className="relative h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full shadow-[0_0_15px_rgba(168,85,247,0.6)]"
                                initial={{ width: 0 }}
                                animate={{ width: `${levelProgress}%` }}
                                transition={{ duration: 1.2, ease: "easeOut" }}
                            >
                                <div className="absolute inset-0 bg-white/20 w-full h-full rounded-full animate-pulse" />
                            </motion.div>
                        </div>
                    </div>

                    {/* Center: Avatar */}
                    <div className="flex flex-col items-center gap-5 shrink-0">
                        <div className="relative group perspective-1000">
                            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-full blur-2xl opacity-30 group-hover:opacity-50 transition-opacity duration-700" />
                            <motion.div 
                                whileHover={{ scale: 1.05, rotateY: 10, rotateX: 5 }}
                                className="relative z-10 p-2 bg-white/40 dark:bg-slate-800/40 rounded-full border-4 border-white/60 dark:border-slate-700/60 shadow-2xl backdrop-blur-xl"
                            >
                                <FinancialAvatar
                                    savingsRate={stats.savingsRate}
                                    level={currentLevel}
                                    monthlySavings={stats.savings}
                                />
                            </motion.div>
                        </div>
                        {/* Botón Compartir */}
                        <motion.button
                            whileHover={{ scale: 1.05, y: -2 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                                setSelectedShareAchievement({
                                    title: `Nivel ${currentLevel} alcanzado`,
                                    desc: `¡He acumulado ${Math.floor(totalXPCheck)} XP con mi disciplina financiera en ControlaT!`,
                                    icon: '🏆',
                                    rarity: currentLevel >= 10 ? 'legendary' : currentLevel >= 5 ? 'epic' : 'rare',
                                    xp: Math.floor(totalXPCheck),
                                })
                            }}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-indigo-500/30 hover:shadow-indigo-500/50 transition-all border border-white/20"
                        >
                            <Share2 size={16} />
                            Compartir Status
                        </motion.button>
                    </div>

                    {/* Right: Tabs */}
                    <div className="flex-1 flex justify-center lg:justify-end w-full lg:w-auto h-full items-end lg:items-center mt-6 lg:mt-0">
                        <div className="flex flex-col sm:flex-row p-2 bg-white/60 dark:bg-black/40 rounded-3xl backdrop-blur-xl border border-white/50 dark:border-white/10 shadow-inner w-full sm:w-auto gap-2">
                            <button
                                onClick={() => setActiveTab('achievements')}
                                className={`px-8 py-3.5 rounded-2xl text-sm font-black transition-all duration-300 w-full sm:w-auto ${activeTab === 'achievements' ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xl scale-100 sm:scale-105' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/20 dark:hover:bg-white/5'}`}
                            >
                                Mis Logros
                            </button>
                            <button
                                onClick={() => setActiveTab('vault')}
                                className={`px-8 py-3.5 rounded-2xl text-sm font-black transition-all duration-300 flex items-center justify-center gap-2 w-full sm:w-auto ${activeTab === 'vault' ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-amber-950 shadow-xl scale-100 sm:scale-105' : 'text-amber-600 dark:text-amber-500 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-white/20 dark:hover:bg-white/5'}`}
                            >
                                <Lock size={18} /> La Bóveda
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Misiones diarias */}
            <div className="lg:hidden">
                <DailyQuests />
            </div>
            <div className="hidden lg:block">
                <div className="rounded-2xl border border-gray-100 dark:border-slate-800/80 overflow-hidden">
                    <DailyQuests />
                </div>
            </div>

            <AnimatePresence mode="wait">
                {activeTab === 'achievements' ? (
                    <motion.div
                        key="list"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -16 }}
                        className="space-y-4"
                    >
                        <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-0.5">Logros</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {ACHIEVEMENTS.map((achievement) => {
                            const isUnlocked = progressMap[achievement.id] >= achievement.target
                            const style = RARITY_STYLES[achievement.rarity]
                            const Icon = achievement.icon

                            // Hide Secret locked achievements
                            if (achievement.secret && !isUnlocked) return null

                            // Rarity Badge
                            const rarityLabel = {
                                common: 'Común', rare: 'Raro', epic: 'Épico', legendary: 'LEGENDARIO'
                            }[achievement.rarity]

                            return (
                                <div
                                    key={achievement.id}
                                    onClick={() => {
                                        if (isUnlocked) {
                                            setSelectedShareAchievement({
                                                title: achievement.title,
                                                desc: achievement.desc,
                                                icon: '🏆',
                                                rarity: achievement.rarity,
                                                xp: achievement.xp,
                                            })
                                        }
                                    }}
                                    className={`
                                        relative p-6 rounded-[2rem] border transition-all duration-500 group overflow-hidden
                                        ${style.border} ${style.bg}
                                        ${isUnlocked ? 'shadow-xl hover:shadow-2xl hover:-translate-y-1 cursor-pointer' : 'opacity-60 grayscale-[0.5]'}
                                        ${achievement.rarity === 'legendary' && isUnlocked ? 'shadow-amber-500/20 hover:shadow-amber-500/40' : ''}
                                    `}
                                >
                                    {/* Legendary Glow Effect */}
                                    {achievement.rarity === 'legendary' && isUnlocked && (
                                        <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                                    )}

                                    {/* Content */}
                                    <div className="relative z-10 flex gap-5">
                                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${style.icon} transform group-hover:scale-110 transition-transform duration-500`}>
                                            <Icon size={32} strokeWidth={2.5} />
                                        </div>
                                        <div className="flex-1 min-w-0 py-1">
                                            <div className="flex justify-between items-center mb-1.5">
                                                <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 ${achievement.rarity === 'legendary' ? 'text-amber-600 dark:text-amber-400' : style.text}`}>
                                                    {rarityLabel}
                                                </span>
                                                {isUnlocked && (
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-full border border-emerald-200/50 dark:border-emerald-800/50">
                                                            +{achievement.xp} XP
                                                        </span>
                                                        <span className="p-1 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-indigo-500 transition-colors" title="Compartir logro">
                                                            <Share2 size={12} />
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                            <h3 className={`font-black text-xl leading-tight truncate ${isUnlocked ? 'text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                                                {achievement.title}
                                            </h3>
                                            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 line-clamp-2 leading-relaxed font-medium">
                                                {achievement.desc}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Progress */}
                                    <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/50">
                                        <div className="flex justify-between text-[11px] font-black mb-2 text-slate-400 uppercase tracking-wider">
                                            <span>Progreso</span>
                                            <span className={isUnlocked ? 'text-emerald-500' : ''}>{Math.floor(progressMap[achievement.id])} / {achievement.target}</span>
                                        </div>
                                        <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-black/5 dark:border-white/5 shadow-inner">
                                            <motion.div
                                                className={`h-full ${achievement.rarity === 'legendary' ? 'bg-gradient-to-r from-amber-400 to-red-500' : 'bg-gradient-to-r from-indigo-400 to-purple-500'}`}
                                                initial={{ width: 0 }}
                                                animate={{ width: `${Math.min((progressMap[achievement.id] / achievement.target) * 100, 100)}%` }}
                                                transition={{ duration: 1, delay: 0.2 }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key="vault"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                    >
                        <TheVault
                            availablePoints={availableAP}
                            unlockedItems={unlockedItems}
                            onPurchase={() => { }} // Legacy
                            onEquip={handleUnlock}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Achievement Share Modal */}
            <AchievementShareModal
                isOpen={!!selectedShareAchievement}
                onClose={() => setSelectedShareAchievement(null)}
                achievement={selectedShareAchievement}
            />
        </div>
    )
}

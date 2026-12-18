import { CheckCircle2, Circle, Clock, Gift, Sparkles } from 'lucide-react'
import { useGamification } from '../../features/gamification/context/GamificationContext'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

export function DailyQuests() {
    const { currentMissions, claimMissionXP, mode } = useGamification()

    // Filter out claimed missions or show them at the end? 
    // Let's show all for context but distinguish them.
    const sortedMissions = [...currentMissions].sort((a, b) => {
        if (a.isClaimed && !b.isClaimed) return 1
        if (!a.isClaimed && b.isClaimed) return -1
        return 0
    })

    return (
        <div className="bg-white/80 dark:bg-slate-900/80 rounded-2xl border border-gray-100 dark:border-slate-800/80 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
                <Clock className="text-amber-500 dark:text-amber-400" size={18} />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Misiones {mode === 'joint' ? 'de Equipo' : 'Diarias'}
                </h3>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 ml-auto">
                    Día del Reto
                </span>
            </div>

            <div className="space-y-3">
                <AnimatePresence mode="popLayout">
                    {sortedMissions.map((mission: any) => {
                        const isReadyToClaim = mission.isCompleted && !mission.isClaimed
                        
                        return (
                            <motion.div
                                layout
                                key={mission.id}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className={cn(
                                    "relative flex flex-col p-4 rounded-2xl border transition-all duration-500 overflow-hidden",
                                    mission.isClaimed
                                        ? "bg-slate-50/50 dark:bg-slate-800/20 border-slate-100 dark:border-slate-800 opacity-60"
                                        : isReadyToClaim
                                            ? "bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-900/20 dark:to-slate-900 border-emerald-200 dark:border-emerald-800/50 shadow-emerald-500/10 shadow-lg scale-[1.02]"
                                            : "bg-white dark:bg-slate-800/50 border-slate-100 dark:border-slate-700"
                                )}
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-3">
                                        <div className={cn(
                                            "w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500",
                                            mission.isClaimed
                                                ? "bg-emerald-500 text-white"
                                                : isReadyToClaim
                                                    ? "bg-emerald-100 dark:bg-emerald-800 text-emerald-600 dark:text-emerald-400 animate-bounce-slow"
                                                    : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500"
                                        )}>
                                            {mission.isClaimed ? <CheckCircle2 size={16} strokeWidth={3} /> : <Circle size={16} />}
                                        </div>
                                        <div className="min-w-0">
                                            <p className={cn(
                                                "text-sm font-bold truncate",
                                                mission.isClaimed ? "text-slate-400 dark:text-slate-500 line-through" : "text-slate-900 dark:text-white"
                                            )}>
                                                {mission.title}
                                            </p>
                                            <p className="text-[10px] text-slate-500 leading-none mt-0.5">
                                                {mission.description}
                                            </p>
                                        </div>
                                    </div>
                                    <span className={cn(
                                        "text-xs font-black",
                                        mission.isClaimed ? "text-slate-300" : "text-amber-500"
                                    )}>
                                        +{mission.xp} XP
                                    </span>
                                </div>

                                {/* Progress Bar */}
                                {!mission.isClaimed && (
                                    <div className="mt-2 flex items-center gap-3">
                                        <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <motion.div
                                                className={cn(
                                                    "h-full rounded-full transition-all duration-700",
                                                    isReadyToClaim ? "bg-emerald-500" : "bg-slate-400 dark:bg-slate-600"
                                                )}
                                                initial={{ width: 0 }}
                                                animate={{ width: `${Math.min((mission.progress / mission.countRequired) * 100, 100)}%` }}
                                            />
                                        </div>
                                        <span className="text-[10px] font-black tracking-tighter text-slate-400 min-w-[30px] text-right">
                                            {mission.progress} / {mission.countRequired}
                                        </span>
                                    </div>
                                )}

                                {/* Claim Action */}
                                {isReadyToClaim && (
                                    <motion.button
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        onClick={() => claimMissionXP(mission.id)}
                                        className="mt-3 w-full py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                                    >
                                        <Gift size={14} />
                                        Reclamar Premio
                                        <Sparkles size={14} />
                                    </motion.button>
                                )}
                            </motion.div>
                        )
                    })}
                </AnimatePresence>
            </div>
        </div>
    )
}

import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect, useRef } from 'react'
import { Flame, CheckCircle2, Circle, X, Trophy, Share2, Calendar, Crown, Info } from 'lucide-react'
import { useGamification } from '../context/GamificationContext'
import { DAILY_MISSIONS } from '../missions'
import { Button } from '../../../components/ui/Button'

export function GamificationOverlay() {
    const {
        isOpen,
        setIsOpen,
        gameState,
        currentMissions,
        shareAchievement,
        claimPrize,
        markIntroSeen
    } = useGamification()

    // Constraint for draggable FAB
    const constraintsRef = useRef(null)

    const [timeRemaining, setTimeRemaining] = useState('')
    const [showInfo, setShowInfo] = useState(false)

    // Auto-open if intro not seen
    useEffect(() => {
        if (!gameState.hasSeenIntro) {
            setIsOpen(true)
        }
    }, [gameState.hasSeenIntro, setIsOpen])

    useEffect(() => {
        const updateTimer = () => {
            const now = new Date()

            // If strictly before start date (Day 0)
            if (gameState.currentDay < 1) {
                const startDate = new Date('2026-02-10T00:00:00')
                const diff = startDate.getTime() - now.getTime()
                if (diff <= 0) {
                    // Should reload or context will handle it on next refresh/render
                    return
                }
                const hours = Math.floor(diff / (1000 * 60 * 60))
                const minutes = Math.floor((diff / (1000 * 60)) % 60)
                const seconds = Math.floor((diff / 1000) % 60)
                setTimeRemaining(`Inicia en: ${hours}h ${minutes}m ${seconds}s`)
                return
            }

            // Normal Daily Timer
            const endOfDay = new Date()
            endOfDay.setHours(23, 59, 59, 999)

            const diff = endOfDay.getTime() - now.getTime()
            if (diff <= 0) {
                setTimeRemaining('00:00:00')
                return
            }

            const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
            const minutes = Math.floor((diff / (1000 * 60)) % 60)
            const seconds = Math.floor((diff / 1000) % 60)

            setTimeRemaining(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`)
        }

        const interval = setInterval(updateTimer, 1000)
        updateTimer()
        return () => clearInterval(interval)
    }, [gameState.currentDay])

    // Calculate daily progress
    const completedToday = currentMissions.filter(m => m.isCompleted).length
    const totalToday = currentMissions.length
    const progressPercent = totalToday > 0 ? (completedToday / totalToday) * 100 : 0
    const isDayComplete = progressPercent === 100 && totalToday > 0

    // Calculate if user has a PERFECT streak (all past days completed)
    const isPerfectStreak = Array.from({ length: 9 }).every((_, i) => {
        const dayNum = i + 1
        if (dayNum >= gameState.currentDay) return true // Future days don't count against streak yet (except current if checked elsewhere)

        const dayMissions = DAILY_MISSIONS.filter(m => m.day === dayNum)
        return dayMissions.every(m => gameState.completedMissions.includes(m.id))
    })

    const handleIntroAction = () => {
        if (!gameState.hasSeenIntro) {
            markIntroSeen()
            // Stay open, just switch view
        } else {
            // If viewing info manually, just go back to main view
            setShowInfo(false)
        }
    }

    // Determine if we should show Intro View
    // 1. If user hasn't seen intro
    // 2. OR if user explicitly clicked Info button
    const showIntroView = isOpen && (!gameState.hasSeenIntro || showInfo)

    // INTRO / INFO VIEW
    if (showIntroView) {
        return (
            <AnimatePresence>
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2rem] overflow-hidden shadow-2xl relative"
                    >
                        <div className="bg-[url('https://images.unsplash.com/photo-1634128221889-82ed6efebfc3?q=80&w=2670&auto=format&fit=crop')] bg-cover bg-center h-48 relative">
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />

                            {/* Close/Back Button for Info Mode */}
                            {gameState.hasSeenIntro && (
                                <button
                                    onClick={() => setShowInfo(false)}
                                    className="absolute top-4 right-4 bg-black/30 hover:bg-black/50 text-white p-2 rounded-full backdrop-blur-sm transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            )}

                            <div className="absolute bottom-4 left-6">
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="bg-yellow-500 text-black px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider inline-block shadow-lg">
                                        Evento Especial para Testers
                                    </span>
                                </div>
                                <h2 className="text-4xl font-black text-white italic uppercase tracking-tighter drop-shadow-md">
                                    Reto de Fuego
                                </h2>
                            </div>
                        </div>

                        <div className="p-8 space-y-6">
                            <div className="space-y-4">
                                <div className="flex items-start gap-4">
                                    <div className="bg-orange-100 dark:bg-orange-900/30 p-3 rounded-2xl">
                                        <Calendar className="text-orange-600 dark:text-orange-400 w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 dark:text-white">9 Días de Desafíos</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Del 10 al 18 de Febrero. Cumple misiones diarias para mejorar tus finanzas.</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-4">
                                    <div className="bg-red-100 dark:bg-red-900/30 p-3 rounded-2xl">
                                        <Flame className="text-red-600 dark:text-red-400 w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 dark:text-white">Racha Perfecta</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Si fallas un día, pierdes la racha perfecta para el premio final. ¡No te rindas!</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-4">
                                    <div className="bg-yellow-100 dark:bg-yellow-900/30 p-3 rounded-2xl">
                                        <Crown className="text-yellow-600 dark:text-yellow-400 w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 dark:text-white">Premio Épico</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Completa los 9 días <strong>PERFECTOS</strong> y gana <strong>6 Meses de Premium GRATIS</strong>.</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-4">
                                    <div className="bg-blue-100 dark:bg-blue-900/30 p-3 rounded-2xl">
                                        <Info className="text-blue-600 dark:text-blue-400 w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-gray-900 dark:text-white">Solo Celular</h3>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">Juega siempre desde tu móvil. Si cambias de dispositivo, podrías perder tu progreso local.</p>
                                    </div>
                                </div>
                            </div>

                            <Button
                                onClick={handleIntroAction}
                                className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white font-bold py-4 rounded-xl text-lg shadow-lg shadow-orange-500/30"
                            >
                                {!gameState.hasSeenIntro ? '¡Acepto el Reto! 🚀' : 'Volver a Misiones'}
                            </Button>
                        </div>
                    </motion.div>
                </div>
            </AnimatePresence>
        )
    }

    return (
        <>
            {/* Invisible constraint container for FAB */}
            <div ref={constraintsRef} className="fixed inset-4 z-40 pointer-events-none" />

            {/* FAB (Floating Action Button) - Draggable */}
            <motion.div
                drag
                dragConstraints={constraintsRef}
                dragMomentum={false}
                dragElastic={0.1}
                whileDrag={{ scale: 1.1, cursor: 'grabbing' }}
                initial={{ scale: 0, rotate: -180, x: 0, y: 0 }}
                animate={{ scale: 1, rotate: 0 }}
                className="fixed bottom-6 left-6 z-40 group touch-none pointer-events-auto"
            >
                {/* Pulse Effect Background */}
                <div className={`absolute inset-0 rounded-full animate-ping opacity-20 ${gameState.currentDay < 1 ? 'bg-purple-500' : 'bg-orange-500'
                    }`} />

                <button
                    onClick={() => setIsOpen(true)}
                    className={`relative flex items-center justify-center w-16 h-16 rounded-full shadow-2xl transition-transform hover:scale-110 active:scale-95 border-4 border-white dark:border-slate-800 ${gameState.currentDay < 1
                        ? 'bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 shadow-purple-500/50'
                        : 'bg-gradient-to-br from-orange-400 via-red-500 to-red-600 shadow-orange-500/50'
                        }`}
                >
                    {/* Inner Ring */}
                    <div className="absolute inset-1 rounded-full border border-white/20" />

                    {gameState.currentDay < 1 ? (
                        <Calendar className="w-8 h-8 text-white animate-pulse" />
                    ) : (
                        <Flame className={`w-8 h-8 text-white ${isDayComplete ? 'drop-shadow-lg' : 'animate-pulse'}`} fill="currentColor" />
                    )}

                    {/* Notification Badge */}
                    {gameState.currentDay >= 1 && !isDayComplete && (
                        <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-yellow-400 text-[10px] font-black text-red-900 border-2 border-white shadow-sm">
                            {totalToday - completedToday}
                        </span>
                    )}
                </button>
            </motion.div>

            {/* Modal Overlay */}
            <AnimatePresence>
                {isOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[2rem] overflow-hidden shadow-2xl border border-orange-200 dark:border-orange-900/30"
                        >
                            {/* Header */}
                            <div className={`p-6 text-white relative overflow-hidden ${gameState.currentDay < 1
                                ? 'bg-gradient-to-br from-blue-600 to-purple-700'
                                : 'bg-gradient-to-br from-orange-500 to-red-600'
                                }`}>
                                <div className="absolute top-0 right-0 p-4 opacity-20 transform rotate-12">
                                    <Trophy size={100} />
                                </div>
                                <div className="relative z-10">
                                    <div className="flex justify-between items-start">
                                        <div className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold mb-2 inline-flex items-center gap-1">
                                            {gameState.currentDay < 1 ? <Calendar size={12} /> : <Flame size={12} className="text-yellow-300" />}
                                            {gameState.currentDay < 1 ? 'Próximamente' : `Día ${gameState.currentDay} de 9`}
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {/* Info Button */}
                                            <button
                                                onClick={() => setShowInfo(true)}
                                                className="bg-white/20 p-1 rounded-full hover:bg-white/30 transition-colors"
                                                title="Información del evento"
                                            >
                                                <Info size={16} />
                                            </button>

                                            <button
                                                onClick={() => setIsOpen(false)}
                                                className="bg-white/20 p-1 rounded-full hover:bg-white/30 transition-colors"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    </div>

                                    {gameState.currentDay < 1 ? (
                                        <>
                                            <h2 className="text-2xl font-black italic tracking-tighter uppercase">
                                                Falta poco...
                                            </h2>
                                            <p className="text-white/90 text-sm font-medium flex items-center gap-2 mt-1">
                                                ⏳ {timeRemaining}
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <h2 className="text-2xl font-black italic tracking-tighter uppercase">
                                                {gameState.currentDay === 9 ? '¡GRAN FINAL!' : 'Reto de Fuego'}
                                            </h2>
                                            <p className="text-orange-100 text-sm font-medium opacity-90 flex items-center gap-2 mt-1">
                                                ⏳ Termina en: <span className="font-mono bg-black/20 px-2 rounded-md">{timeRemaining}</span>
                                            </p>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Body */}
                            <div className="p-6 space-y-6">

                                {/* Streak Tracker for Verification */}
                                <div className="px-6 pt-4 pb-0">
                                    <div className="flex justify-between items-center bg-gray-50 dark:bg-slate-800/50 p-3 rounded-xl border border-gray-100 dark:border-slate-700/50">
                                        {Array.from({ length: 9 }).map((_, i) => {
                                            const dayNum = i + 1
                                            let status = 'future' // default

                                            // Check if ALL missions for this specific day were completed
                                            const dayMissions = DAILY_MISSIONS.filter(m => m.day === dayNum)
                                            const isDayFullyComplete = dayMissions.every(m => gameState.completedMissions.includes(m.id))


                                            if (dayNum < gameState.currentDay) {
                                                status = isDayFullyComplete ? 'completed' : 'failed'
                                            } else if (dayNum === gameState.currentDay) {
                                                status = isDayComplete ? 'completed' : 'current'
                                            }


                                            return (
                                                <div key={dayNum} className="flex flex-col items-center gap-1">
                                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border ${status === 'completed' ? 'bg-emerald-500 border-emerald-500 text-white' :
                                                        status === 'current' ? 'bg-orange-500 border-orange-500 text-white animate-pulse' :
                                                            status === 'failed' ? 'bg-red-500 border-red-500 text-white' :
                                                                'bg-gray-200 dark:bg-slate-700 border-gray-300 dark:border-slate-600 text-gray-400 dark:text-slate-500'
                                                        }`}>
                                                        {status === 'completed' ? <CheckCircle2 size={12} /> :
                                                            status === 'failed' ? <X size={12} /> :
                                                                dayNum}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                    <p className="text-[10px] text-center text-gray-400 mt-2">
                                        * Captura esta pantalla como prueba de tu victoria diaria.
                                    </p>
                                </div>
                                {gameState.currentDay < 1 ? (
                                    <div className="text-center py-8">
                                        <p className="text-gray-600 dark:text-gray-300 mb-4">
                                            El reto comienza el <strong>10 de Febrero</strong>.
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            Prepárate para cumplir misiones diarias, mejorar tus finanzas y ganar premios exclusivos.
                                        </p>
                                    </div>
                                ) : (
                                    /* Missions List */
                                    <div className="space-y-3">
                                        {currentMissions.map((mission) => (
                                            <div
                                                key={mission.id}
                                                className={`flex items-start gap-3 p-3 rounded-2xl border transition-all ${mission.isCompleted
                                                    ? 'bg-emerald-50 border-emerald-100 dark:bg-emerald-900/10 dark:border-emerald-900/30'
                                                    : 'bg-zinc-50 border-zinc-100 dark:bg-slate-800 dark:border-slate-700'
                                                    }`}
                                            >
                                                <div className="mt-1">
                                                    {mission.isCompleted ? (
                                                        <CheckCircle2 className="text-emerald-500 w-6 h-6 animate-bounce" />
                                                    ) : (
                                                        <Circle className="text-zinc-300 dark:text-slate-600 w-6 h-6" />
                                                    )}
                                                </div>
                                                <div className="flex-1">
                                                    <h4 className={`text-sm font-bold ${mission.isCompleted ? 'text-emerald-700 dark:text-emerald-400 line-through' : 'text-zinc-800 dark:text-zinc-200'}`}>
                                                        {mission.title}
                                                    </h4>
                                                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                                                        {mission.description}
                                                    </p>
                                                    {mission.countRequired > 1 && !mission.isCompleted && (
                                                        <div className="mt-2 h-1.5 w-full bg-zinc-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-orange-500 rounded-full transition-all"
                                                                style={{ width: `${((mission.progress || 0) / mission.countRequired) * 100}%` }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                                {mission.targetAction === 'SHARE_ACHIEVEMENT' && (
                                                    <Button
                                                        size="icon"
                                                        className="h-8 w-8 bg-green-500 hover:bg-green-600 text-white rounded-xl shadow-lg shadow-green-500/20"
                                                        onClick={shareAchievement}
                                                    >
                                                        <Share2 size={14} />
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Day 9 Prize Logic (Requires Perfect Streak) */}
                                {gameState.currentDay === 9 && isDayComplete && isPerfectStreak && !gameState.hasClaimedPrize && (
                                    <div className="animate-in zoom-in duration-500">
                                        <Button
                                            onClick={claimPrize}
                                            className="w-full bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-white font-black py-4 rounded-2xl shadow-xl shadow-orange-500/30 text-lg uppercase tracking-widest animate-pulse"
                                        >
                                            👑 Reclamar Premio
                                        </Button>
                                    </div>
                                )}

                                {gameState.currentDay === 9 && isDayComplete && !isPerfectStreak && !gameState.hasClaimedPrize && (
                                    <div className="text-center p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700 text-gray-500 font-medium text-sm">
                                        ¡Reto finalizado! 🏁 Completaste el día final, pero necesitabas una racha perfecta de 9 días para el premio mayor. ¡Bien jugado!
                                    </div>
                                )}

                                {gameState.hasClaimedPrize && (
                                    <div className="text-center p-4 bg-yellow-50 dark:bg-yellow-900/10 rounded-2xl border border-yellow-200 text-yellow-700 dark:text-yellow-400 font-bold text-sm">
                                        ¡Premio Canjeado! Disfruta tus 6 meses Premium. 🎉
                                    </div>
                                )}

                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </>
    )
}

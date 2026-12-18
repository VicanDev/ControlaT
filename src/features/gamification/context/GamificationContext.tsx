import React, { createContext, useContext, useEffect, useState } from 'react'
import { DAILY_MISSIONS, START_DATE } from '../missions'
import type { GameState, Mission, MissionAction } from '../types'
import { toast } from 'react-hot-toast'
import confetti from 'canvas-confetti'
import { useAuth } from '../../../context/AuthContext'
import { useWorld } from '../../../context/WorldContext'

interface GamificationContextType {
    gameState: GameState
    currentMissions: Mission[]
    checkMission: (action: MissionAction) => void
    claimMissionXP: (missionId: string) => void
    shareAchievement: () => void
    claimPrize: () => void
    daysRemaining: number
    isOpen: boolean
    setIsOpen: (v: boolean) => void
    debugAdvanceDay: () => void // For testing
    markIntroSeen: () => void
    mode: 'personal' | 'joint'
}

const GamificationContext = createContext<GamificationContextType | undefined>(undefined)

export function GamificationProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth()
    const { mode } = useWorld()
    
    // Initial state factory
    const createInitialState = (): GameState => ({
        currentDay: 1,
        startDate: START_DATE.toISOString(),
        completedMissions: [],
        claimedMissions: [],
        missionProgress: {},
        hasSeenIntro: false,
        hasClaimedPrize: false,
        hasFailed: false
    })

    const [personalState, setPersonalState] = useState<GameState>(createInitialState())
    const [jointState, setJointState] = useState<GameState>(createInitialState())
    const [isOpen, setIsOpen] = useState(false)

    // Derived active state
    const gameState = mode === 'joint' ? jointState : personalState
    const setGameState = mode === 'joint' ? setJointState : setPersonalState

    // Persistence Logic
    useEffect(() => {
        if (!user) return

        const personalKey = `gamification_v1_${user.id}`
        const jointKey = `gamification_joint_${user.id}`

        const loadState = (key: string, isJoint: boolean) => {
            const saved = localStorage.getItem(key)
            if (saved) {
                try {
                    const parsed = JSON.parse(saved) as GameState
                    // Ensure claimedMissions exists (migration)
                    if (!parsed.claimedMissions) parsed.claimedMissions = []
                    return parsed
                } catch (e) { console.error(e) }
            }
            // Legacy recovery for personal ONLY
            if (!isJoint) {
                const legacy = localStorage.getItem('gamification_v1')
                if (legacy) {
                    try {
                        const parsed = JSON.parse(legacy) as GameState
                        if (!parsed.claimedMissions) parsed.claimedMissions = []
                        return parsed
                    } catch (e) { console.error(e) }
                }
            }
            return createInitialState()
        }

        setPersonalState(loadState(personalKey, false))
        setJointState(loadState(jointKey, true))

        // Calculate day logic (Static for both)
        const startDate = new Date('2026-02-10T00:00:00')
        const now = new Date()
        const diffDays = Math.ceil((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
        let calculatedDay = diffDays < 1 ? 0 : diffDays
        if (calculatedDay > 9) calculatedDay = 9

        setPersonalState(prev => prev.currentDay !== calculatedDay ? { ...prev, currentDay: calculatedDay } : prev)
        setJointState(prev => prev.currentDay !== calculatedDay ? { ...prev, currentDay: calculatedDay } : prev)
    }, [user])

    // Save states
    useEffect(() => {
        if (user) {
            localStorage.setItem(`gamification_v1_${user.id}`, JSON.stringify(personalState))
            localStorage.setItem(`gamification_joint_${user.id}`, JSON.stringify(jointState))
        }
    }, [personalState, jointState, user])

    const currentMissions = DAILY_MISSIONS.filter(m => m.day === gameState.currentDay).map(m => ({
        ...m,
        isCompleted: gameState.completedMissions.includes(m.id),
        isClaimed: gameState.claimedMissions?.includes(m.id) || false,
        progress: gameState.missionProgress[m.id] || 0
    }))

    const checkMission = (action: MissionAction) => {
        if (gameState.hasFailed && action !== 'SHARE_ACHIEVEMENT') return
        if (gameState.currentDay < 1) return

        const relevantMissions = currentMissions.filter(m => m.targetAction === action && !m.isCompleted)
        if (relevantMissions.length === 0) return

        let newState = { ...gameState }
        let missionCompleted = false

        relevantMissions.forEach(mission => {
            const currentProgress = (newState.missionProgress[mission.id] || 0) + 1
            newState.missionProgress[mission.id] = currentProgress

            if (currentProgress >= mission.countRequired) {
                if (!newState.completedMissions.includes(mission.id)) {
                    newState.completedMissions.push(mission.id)
                    missionCompleted = true
                }
            }
        })

        if (missionCompleted) {
            setGameState(newState)
            toast.success('🎯 ¡Misión lista para reclamar!', { icon: '✨' })
        } else {
            setGameState(newState)
        }
    }

    const claimMissionXP = (missionId: string) => {
        const mission = currentMissions.find(m => m.id === missionId)
        if (!mission || !mission.isCompleted || mission.isClaimed) return

        setGameState(prev => ({
            ...prev,
            claimedMissions: [...(prev.claimedMissions || []), missionId]
        }))

        // The Dopamine Hit
        confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: mode === 'joint' ? ['#6366f1', '#a855f7', '#ffffff'] : ['#3b82f6', '#22c55e', '#ffffff']
        })

        toast.success(`🎯 +${mission.xp} XP Reclamados!`, {
            duration: 4000,
            icon: '🔥'
        })
    }

    const shareAchievement = () => {
        // Organic Marketing Share
        let text = ''
        if (mode === 'joint') {
            // Joint Mode: Team effort
            text = encodeURIComponent("¡Estamos dominando nuestras finanzas en equipo! 👫💸 Con ControlaT, estamos alcanzando nuestras metas mucho más rápido. ¡Tú también puedes! 🚀 https://controla-t.vercel.app/")
        } else if (gameState.hasFailed) {
            // Strategic Marketing: Focus on helpfulness + renewed purpose
            text = encodeURIComponent("¡Ser Tester de ControlaT me ayudó mucho! 🧠💰 Creía que tenía el control, pero esta App me demostró que puedo mejorar mucho más mis finanzas. ¡A empezar de cero y hacerlo bien! 🚀 https://controla-t.vercel.app/")
        } else {
            // Strategic Marketing: Focus on tool discovery + results
            text = encodeURIComponent("¡Encontré la herramienta definitiva! 🛠️ He puesto a prueba a ControlaT y mis finanzas están a otro nivel. Descubre cómo lo logré aquí: https://controla-t.vercel.app/")
        }
        window.open(`https://wa.me/?text=${text}`, '_blank')
        checkMission('SHARE_ACHIEVEMENT')
    }

    const claimPrize = () => {
        setGameState(prev => ({ ...prev, hasClaimedPrize: true }))
        confetti({ particleCount: 500, spread: 360 })

        // Manual Prize Claim via WhatsApp
        const text = encodeURIComponent("¡Hola! 🏆 He completado el Reto de 9 días de ControlaT. Adjunto mi captura de pantalla donde se ven mis 9 días completados. Quiero reclamar mis 6 meses Premium.")
        window.open(`https://wa.me/51977908954?text=${text}`, '_blank')

        toast.success('👑 ¡Solicitud enviada! No olvides enviar tu captura de pantalla.', { duration: 6000 })
    }

    const debugAdvanceDay = () => {
        setGameState(prev => ({ ...prev, currentDay: Math.min(prev.currentDay + 1, 10) }))
    }

    const markIntroSeen = () => {
        setGameState(prev => ({ ...prev, hasSeenIntro: true }))
    }

    // Days remaining till Feb 20
    const daysRemaining = 10 - gameState.currentDay

    return (
        <GamificationContext.Provider value={{
            gameState,
            currentMissions: currentMissions as any,
            checkMission,
            claimMissionXP,
            shareAchievement,
            claimPrize,
            daysRemaining,
            isOpen,
            setIsOpen,
            debugAdvanceDay,
            markIntroSeen,
            mode
        }}>
            {children}
        </GamificationContext.Provider>
    )
}

export function useGamification() {
    const context = useContext(GamificationContext)
    if (!context) throw new Error('useGamification must be used within GamificationProvider')
    return context
}

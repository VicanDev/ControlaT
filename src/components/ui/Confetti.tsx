// =====================================================
// CONTROLAT - Confetti Celebration Component
// Animated confetti effect for achievements and completions
// =====================================================

import { useEffect, useState } from 'react'

interface ConfettiPiece {
    id: number
    x: number
    color: string
    delay: number
    duration: number
}

interface ConfettiProps {
    isActive: boolean
    duration?: number // How long the confetti shows (ms)
    onComplete?: () => void
}

const COLORS = [
    '#10B981', // emerald
    '#3B82F6', // blue
    '#8B5CF6', // purple
    '#F59E0B', // amber
    '#EC4899', // pink
    '#06B6D4', // cyan
]

export function Confetti({ isActive, duration = 3000, onComplete }: ConfettiProps) {
    const [pieces, setPieces] = useState<ConfettiPiece[]>([])

    useEffect(() => {
        if (isActive) {
            // Generate confetti pieces
            const newPieces = Array.from({ length: 50 }, (_, i) => ({
                id: i,
                x: Math.random() * 100, // percentage across screen
                color: COLORS[Math.floor(Math.random() * COLORS.length)],
                delay: Math.random() * 0.5,
                duration: 2 + Math.random() * 2,
            }))
            setPieces(newPieces)

            // Clear after duration
            const timer = setTimeout(() => {
                setPieces([])
                onComplete?.()
            }, duration)

            return () => clearTimeout(timer)
        }
    }, [isActive, duration, onComplete])

    if (!isActive && pieces.length === 0) return null

    return (
        <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
            {pieces.map((piece) => (
                <div
                    key={piece.id}
                    className="absolute w-3 h-3 rounded-sm"
                    style={{
                        left: `${piece.x}%`,
                        top: '-20px',
                        backgroundColor: piece.color,
                        animation: `confetti-fall ${piece.duration}s ease-out ${piece.delay}s forwards`,
                        transform: `rotate(${Math.random() * 360}deg)`,
                    }}
                />
            ))}

            {/* CSS Animation */}
            <style>{`
                @keyframes confetti-fall {
                    0% {
                        transform: translateY(0) rotate(0deg);
                        opacity: 1;
                    }
                    100% {
                        transform: translateY(100vh) rotate(720deg);
                        opacity: 0;
                    }
                }
            `}</style>
        </div>
    )
}

/**
 * Hook to easily trigger confetti
 */
export function useConfetti() {
    const [showConfetti, setShowConfetti] = useState(false)

    const celebrate = () => {
        setShowConfetti(true)
    }

    const stop = () => {
        setShowConfetti(false)
    }

    return {
        showConfetti,
        celebrate,
        stop,
        ConfettiComponent: () => (
            <Confetti
                isActive={showConfetti}
                onComplete={() => setShowConfetti(false)}
            />
        )
    }
}

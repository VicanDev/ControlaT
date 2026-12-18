import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { useDraggablePosition } from '../../hooks/useDraggablePosition'
import { isIOS } from '../../utils/device'
import { cn } from '../../lib/utils'
import { ChatAssistant } from '../tools/ChatAssistant'

export interface DraggableUtilityButtonsProps {
    isPremium: boolean
    onReferral: () => void
}

export function DraggableUtilityButtons({ isPremium, onReferral }: DraggableUtilityButtonsProps) {
    const [isDragging, setIsDragging] = useState(false)
    const constraintsRef = useRef<HTMLDivElement>(null)
    const { initialPosition, onDragEnd } = useDraggablePosition('controlat_utility_fab_pos_v2')

    return (
        <>
            <div ref={constraintsRef} className="fixed inset-0 pointer-events-none z-[28]" />
            <motion.div
                drag
                dragConstraints={constraintsRef}
                dragElastic={0.08}
                dragMomentum={false}
                initial={{ x: initialPosition.x, y: initialPosition.y }}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={(e, info) => {
                    onDragEnd(e, info)
                    setTimeout(() => setIsDragging(false), 50)
                }}
                className="fixed z-30 flex flex-col gap-3 touch-none top-[40vh] left-4 lg:top-auto lg:left-auto lg:bottom-32 lg:right-6 items-start lg:items-end"
            >
                <button
                    onClick={() => { if (!isDragging) onReferral() }}
                    className={cn(
                        'w-12 h-12 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 ring-4 ring-amber-500/30 border border-yellow-200 flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all duration-300 cursor-grab active:cursor-grabbing animate-glow-pulse',
                        !isIOS() && 'animate-bounce [animation-duration:3s]'
                    )}
                    aria-label="Invita amigos y gana meses Plus"
                >
                    🎁
                </button>
                {isPremium && <ChatAssistant />}
            </motion.div>
        </>
    )
}

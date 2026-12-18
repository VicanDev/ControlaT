import { useState, useEffect, useRef } from 'react'
import { useProfile } from '@/context/ProfileContext'
import { isIOS } from '@/utils/device'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRightLeft, CreditCard, Bot } from 'lucide-react'

// --- Custom Ultra-Premium AI Icon ---
const PremiumAIIcon = ({ isOpen }: { isOpen: boolean }) => (
    <div className="relative w-8 h-8 lg:w-9 lg:h-9 flex items-center justify-center">
        {/* Glowing Core */}
        <div className={`absolute inset-1 rounded-full blur-[8px] transition-all duration-500 ${isOpen ? 'bg-white/20' : 'bg-fuchsia-400/80 animate-pulse'}`} />
        
        {/* Orbital Ring 1 */}
        <div className={`absolute -inset-[3px] rounded-full border border-cyan-300/40 mix-blend-screen transition-transform duration-700 ease-out ${isOpen ? 'scale-75 opacity-0' : 'animate-[spin_4s_linear_infinite]'} [clip-path:polygon(0_0,100%_0,100%_50%,0_50%)]`} />
        
        {/* Orbital Ring 2 */}
        <div className={`absolute -inset-[3px] rounded-full border border-fuchsia-400/50 mix-blend-screen transition-transform duration-700 ease-out ${isOpen ? 'scale-75 opacity-0' : 'animate-[spin_3s_linear_infinite_reverse]'} [clip-path:polygon(0_50%,100%_50%,100%_100%,0_100%)]`} />

        {/* Dynamic Center Star / Cross */}
        <motion.div 
            className="relative z-10 drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]"
            animate={{ rotate: isOpen ? 135 : 0, scale: isOpen ? 0.8 : 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
        >
            <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 lg:w-7 lg:h-7">
                {/* 4-Pointed AI Star path */}
                <path 
                    d="M12 1.5C12 7.5 16.5 12 22.5 12C16.5 12 12 16.5 12 22.5C12 16.5 7.5 12 1.5 12C7.5 12 12 7.5 12 1.5Z" 
                    fill={isOpen ? "currentColor" : "url(#premium-ai-grad)"} 
                />
                <defs>
                    <linearGradient id="premium-ai-grad" x1="1.5" y1="1.5" x2="22.5" y2="22.5" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#ffffff" />
                        <stop offset="0.5" stopColor="#e0e7ff" />
                        <stop offset="1" stopColor="#c7d2fe" />
                    </linearGradient>
                </defs>
            </svg>
        </motion.div>
    </div>
)

interface FloatingActionMenuProps {
    onAddTransaction: () => void
    onTransfer?: () => void
}

export function FloatingActionMenu({ onAddTransaction, onTransfer }: FloatingActionMenuProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [isChatOpen, setIsChatOpen] = useState(false)
    const [isDragging] = useState(false)
    const [showLabel, setShowLabel] = useState(true)
    const { isPremium } = useProfile()
    /** iOS PWA: animaciones CSS continuas (pulse/spin) encarecen compositor/WebKit */
    const reduceFabMotion = isIOS()

    const constraintsRef = useRef<HTMLDivElement>(null)

    // 📡 Listen to ChatAssistant visibility to avoid overlap
    useEffect(() => {
        const handleChatVisibility = (e: any) => {
            setIsChatOpen(e.detail.isOpen)
            if (e.detail.isOpen) setIsOpen(false) // Close menu if chat opens
        }
        window.addEventListener('chat-assistant-visibility', handleChatVisibility)
        return () => window.removeEventListener('chat-assistant-visibility', handleChatVisibility)
    }, [])

    // ⏱️ Auto-collapse FAB label after 3 seconds (Meta AI style)
    useEffect(() => {
        const t = setTimeout(() => setShowLabel(false), 3000)
        return () => clearTimeout(t)
    }, [])

    // 🎹 Keyboard Shortcuts for Power Users (Web)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Only trigger if not typing in an input/textarea
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
                return
            }

            if (e.key === '+' || e.key === 'n' || e.key === 'N') {
                setIsOpen(prev => !prev)
            }
            if (e.key === 'Escape' && isOpen) {
                setIsOpen(false)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [isOpen])

    // Animation variants
    const menuVariants = {
        closed: { opacity: 0, scale: 0.5, y: 20 },
        open: { opacity: 1, scale: 1, y: 0 }
    }

    const handleFabClick = () => {
        // Ignorar tap si se estaba arrastrando
        if (isDragging) return
        setIsOpen(!isOpen)
    }

    return (
        <>
            {/* Área de constraints para el drag — cubre toda la pantalla */}
            <div ref={constraintsRef} className="fixed inset-0 pointer-events-none z-[89]" />

            <motion.div
                initial={{ x: 0, y: 0 }}
                animate={{ opacity: isChatOpen ? 0 : 1, scale: isChatOpen ? 0.8 : 1 }}
                transition={{ duration: 0.2 }}
                className={`fixed bottom-24 lg:bottom-10 right-4 lg:right-6 z-[90] flex flex-col items-end gap-3 touch-none ${isChatOpen ? 'pointer-events-none' : ''}`}
            >
                {/* Backdrop for closing — transparent overlay behind action buttons */}
                <AnimatePresence>
                    {isOpen && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[-1] pointer-events-auto"
                            onClick={() => setIsOpen(false)}
                        />
                    )}
                </AnimatePresence>

                {/* Expanded Menu Actions */}
                <AnimatePresence>
                    {isOpen && (
                        <>
                            {/* Option 3: AI Assistant (Premium Only) */}
                            {isPremium && (
                                <motion.button
                                    initial="closed"
                                    animate="open"
                                    exit="closed"
                                    variants={menuVariants}
                                    transition={{ duration: 0.2, delay: 0.1 }}
                                    onClick={() => {
                                        setIsOpen(false)
                                        window.dispatchEvent(new CustomEvent('open-chat-assistant'))
                                    }}
                                    className="pointer-events-auto flex items-center gap-3 pr-2 group"
                                >
                                    <span className="bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg text-xs lg:text-sm font-bold shadow-sm whitespace-nowrap border border-slate-100 dark:border-slate-700">
                                        Asistente IA
                                    </span>
                                    <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-600/30 group-hover:scale-110 transition-transform">
                                        <Bot size={18} className="lg:w-6 lg:h-6" />
                                    </div>
                                </motion.button>
                            )}

                            {/* Option 2: Transfer */}
                            <motion.button
                                initial="closed"
                                animate="open"
                                exit="closed"
                                variants={menuVariants}
                                transition={{ duration: 0.2, delay: 0.05 }}
                                onClick={() => {
                                    setIsOpen(false)
                                    if (onTransfer) onTransfer()
                                }}
                                className="pointer-events-auto flex items-center gap-3 pr-2 group"
                            >
                                <span className="bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg text-xs lg:text-sm font-bold shadow-sm whitespace-nowrap border border-slate-100 dark:border-slate-700">
                                    Transferir entre mis cuentas
                                </span>
                                <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-pink-500 text-white flex items-center justify-center shadow-lg shadow-pink-500/30 group-hover:scale-110 transition-transform">
                                    <ArrowRightLeft size={18} className="lg:w-6 lg:h-6" />
                                </div>
                            </motion.button>

                            {/* Option 1: Add Transaction */}
                            <motion.button
                                initial="closed"
                                animate="open"
                                exit="closed"
                                variants={menuVariants}
                                transition={{ duration: 0.2, delay: 0 }}
                                onClick={() => {
                                    setIsOpen(false)
                                    onAddTransaction()
                                }}
                                className="pointer-events-auto flex items-center gap-3 pr-2 group"
                            >
                                <span className="bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-lg text-xs lg:text-sm font-bold shadow-sm whitespace-nowrap border border-slate-100 dark:border-slate-700">
                                    Añadir Transacción
                                </span>
                                <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 group-hover:scale-110 transition-transform">
                                    <CreditCard size={18} className="lg:w-6 lg:h-6" />
                                </div>
                            </motion.button>
                        </>
                    )}
                </AnimatePresence>

                <motion.div layout className="relative group/fab pointer-events-auto">
                    {/* Outer Glow Effect */}
                    <motion.div layout className={`absolute -inset-1 rounded-full blur-md transition-opacity duration-300 ${isOpen
                        ? 'opacity-0'
                        : reduceFabMotion
                            ? 'opacity-60 bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-500'
                            : 'opacity-75 group-hover/fab:opacity-100 bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 animate-pulse'
                        }`} />

                    {/* Spinning Border Container (Meta AI Style) */}
                    {!reduceFabMotion && !isOpen && (
                        <motion.div layout className="absolute -inset-[2px] rounded-full overflow-hidden">
                            <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 animate-[spin_3s_linear_infinite]" />
                        </motion.div>
                    )}

                    {/* Main Button */}
                    <motion.button
                        id="quick-actions"
                        layout
                        onClick={handleFabClick}
                        whileTap={{ scale: isDragging ? 1 : 0.9 }}
                        className={`relative h-14 lg:h-16 flex items-center justify-center shadow-2xl transition-all duration-300 z-10 cursor-grab active:cursor-grabbing overflow-hidden rounded-full ${
                            isOpen
                                ? 'w-14 lg:w-16 bg-slate-800 dark:bg-white text-white dark:text-slate-900'
                                : `bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 text-white ${showLabel ? 'px-5 w-auto' : 'w-14 lg:w-16'}`
                        }`}
                    >
                        <motion.div layout className="flex items-center justify-center">
                            <PremiumAIIcon isOpen={isOpen} />
                        </motion.div>
                        
                        <AnimatePresence>
                            {showLabel && !isOpen && (
                                <motion.span
                                    initial={{ width: 0, opacity: 0, marginLeft: 0 }}
                                    animate={{ width: 'auto', opacity: 1, marginLeft: 8 }}
                                    exit={{ width: 0, opacity: 0, marginLeft: 0 }}
                                    className="whitespace-nowrap font-bold text-sm lg:text-base pr-1 tracking-tight"
                                >
                                    Nuevo registro
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </motion.button>
                </motion.div>
            </motion.div>
        </>
    )
}

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Users, Heart, Sparkles, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useProfile } from '@/context/ProfileContext'
import confetti from 'canvas-confetti'

interface JointWelcomeOverlayProps {
    partnerName?: string
    onClose: () => void
}

export const JointWelcomeOverlay: React.FC<JointWelcomeOverlayProps> = ({ partnerName, onClose }) => {
    const { profile } = useProfile()
    const [isVisible, setIsVisible] = useState(true)

    useEffect(() => {
        // Trigger confetti when it shows up
        const timer = setTimeout(() => {
            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#3b82f6', '#f59e0b', '#10b981'],
                zIndex: 9999
            })
        }, 800)
        return () => clearTimeout(timer)
    }, [])

    const handleStart = () => {
        setIsVisible(false)
        // Give time for exit animation
        setTimeout(onClose, 500)
    }

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[10000] flex items-center justify-center p-4 overflow-hidden"
                >
                    {/* Background with the generated image */}
                    <div 
                        className="absolute inset-0 bg-cover bg-center transition-transform duration-[10000ms] scale-110 animate-ken-burns"
                        style={{ 
                            backgroundImage: `url('/img/joint_welcome_bg.png')`,
                            filter: 'brightness(0.6)'
                        }}
                    />
                    
                    {/* Animated gradients for extra premium feel */}
                    <div className="absolute inset-0 bg-gradient-to-br from-primary-900/40 via-transparent to-blue-900/40 mix-blend-overlay" />

                    <motion.div
                        initial={{ opacity: 0, y: 30, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.05 }}
                        transition={{ delay: 0.2, duration: 0.5, ease: "easeOut" }}
                        className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-[2.5rem] p-7 md:p-12 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)] flex flex-col items-center text-center gap-7"
                    >
                        {/* Icon Header */}
                        <div className="relative">
                            <motion.div 
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.4 }}
                                className="h-24 w-24 rounded-3xl bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-2xl"
                            >
                                <Users size={48} strokeWidth={1.5} />
                            </motion.div>
                            <motion.div 
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.8 }}
                                className="absolute -top-2 -right-2 h-10 w-10 rounded-full bg-emerald-500 flex items-center justify-center text-white border-4 border-white dark:border-slate-900 shadow-lg"
                            >
                                <Heart size={20} fill="currentColor" />
                            </motion.div>
                        </div>

                        {/* Text Content */}
                        <div className="space-y-4">
                            <motion.h1 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.6 }}
                                className="text-2xl md:text-4xl font-black italic tracking-tighter text-gray-900 dark:text-white leading-tight uppercase"
                            >
                                ¡Bienvenidos a su nueva vida financiera juntos!
                            </motion.h1>
                            <motion.p 
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.8 }}
                                className="text-gray-500 dark:text-slate-400 text-sm md:text-base font-medium leading-relaxed"
                            >
                                {partnerName 
                                    ? `Hola ${profile?.full_name?.split(' ')[0]}, tú y ${partnerName.split(' ')[0]} ahora son un equipo. `
                                    : "Ahora son un equipo oficial. "}
                                A partir de este momento, cada registro construye su futuro compartido. ¡Empecemos con éxito! 💸
                            </motion.p>
                        </div>

                        {/* Features List */}
                        <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1 }}
                            className="bg-gray-50 dark:bg-slate-800/50 rounded-2xl p-6 w-full space-y-4 border border-gray-100 dark:border-white/5"
                        >
                            <div className="flex items-center gap-3 text-left">
                                <div className="h-8 w-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                                    <CheckCircle2 size={18} />
                                </div>
                                <p className="text-xs font-bold text-gray-700 dark:text-slate-200">Historial de gastos fusionado al 100%</p>
                            </div>
                            <div className="flex items-center gap-3 text-left">
                                <div className="h-8 w-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
                                    <Sparkles size={18} />
                                </div>
                                <p className="text-xs font-bold text-gray-700 dark:text-slate-200">Identificación de autor en cada movimiento</p>
                            </div>
                        </motion.div>

                        {/* Action Button */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 1.2 }}
                            className="w-full"
                        >
                            <Button 
                                onClick={handleStart}
                                className="w-full h-15 rounded-2xl bg-blue-600 text-white hover:bg-blue-700 font-black text-lg tracking-wider shadow-xl shadow-blue-500/20 transition-all active:scale-95"
                            >
                                EMPEZAR AHORA
                            </Button>
                        </motion.div>

                        <p className="text-[10px] text-gray-400 dark:text-white/20 uppercase tracking-[0.2em] font-bold">Controlat · Tu éxito es el nuestro</p>
                    </motion.div>
                </motion.div>
            )}
            
            {/* Global Styles for the animation */}
            <style dangerouslySetInnerHTML={{ __html: `
                @keyframes kenburns {
                    0% { transform: scale(1.1) translate(0, 0); }
                    50% { transform: scale(1.15) translate(-1%, -1%); }
                    100% { transform: scale(1.1) translate(0, 0); }
                }
                .animate-ken-burns {
                    animation: kenburns 40s ease-in-out infinite;
                }
            `}} />
        </AnimatePresence>
    )
}

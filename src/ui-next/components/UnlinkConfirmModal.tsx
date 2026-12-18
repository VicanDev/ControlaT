
import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ShieldAlert, HeartOff, X, ArrowRight, UserMinus } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface UnlinkConfirmModalProps {
    isOpen: boolean
    onClose: () => void
    onConfirm: () => void
    memberName?: string
    isLeaving?: boolean // true if the user is leaving, false if removing someone else
}

export const UnlinkConfirmModal: React.FC<UnlinkConfirmModalProps> = ({ 
    isOpen, 
    onClose, 
    onConfirm, 
    memberName,
    isLeaving = false 
}) => {
    const [step, setStep] = useState(1)

    const handleNext = () => setStep(2)
    const handleFinalConfirm = () => {
        onConfirm()
        onClose()
    }

    // Reset step when closed
    React.useEffect(() => {
        if (!isOpen) setTimeout(() => setStep(1), 300)
    }, [isOpen])

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[11000] flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
                    />

                    {/* Modal Content */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl border border-slate-200 dark:border-slate-800 p-8 overflow-hidden"
                    >
                        <button 
                            onClick={onClose}
                            className="absolute top-6 right-6 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-400"
                        >
                            <X size={20} />
                        </button>

                        <AnimatePresence mode="wait">
                            {step === 1 ? (
                                <motion.div
                                    key="step1"
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="flex flex-col items-center text-center gap-6"
                                >
                                    <div className="h-20 w-20 rounded-3xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center text-amber-500 shadow-inner">
                                        <HeartOff size={40} />
                                    </div>

                                    <div className="space-y-3">
                                        <h2 className="text-2xl font-black text-slate-900 dark:text-white leading-tight">
                                            {isLeaving 
                                                ? "¿Están seguros de separar sus mundos?" 
                                                : `¿Eliminar a ${memberName?.split(' ')[0]} del equipo?`}
                                        </h2>
                                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                            Al desvincularse, ya no podrán ver los gastos, metas ni cuentas del otro en tiempo real. 
                                            La transparencia total que han construido se detendrá aquí.
                                        </p>
                                    </div>

                                    <Button
                                        onClick={handleNext}
                                        className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-black text-sm tracking-wide shadow-lg shadow-amber-500/20 group"
                                    >
                                        ENTIENDO, CONTINUAR
                                        <ArrowRight size={18} className="ml-2 group-hover:translate-x-1 transition-transform" />
                                    </Button>
                                    
                                    <button 
                                        onClick={onClose}
                                        className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 uppercase tracking-widest transition-colors"
                                    >
                                        Mantenernos unidos
                                    </button>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="step2"
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="flex flex-col items-center text-center gap-6"
                                >
                                    <div className="h-20 w-20 rounded-3xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center text-red-500 shadow-inner">
                                        <ShieldAlert size={40} />
                                    </div>

                                    <div className="space-y-3">
                                        <h2 className="text-2xl font-black text-slate-900 dark:text-white leading-tight">
                                            Confirmación Final
                                        </h2>
                                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                            Esta acción es inmediata. Sus datos personales seguirán existiendo por separado, 
                                            pero el <strong>Mundo Compartido</strong> dejará de ser su centro compartido. 
                                            ¿Deseas proceder con la desvinculación?
                                        </p>
                                    </div>

                                    <div className="flex flex-col w-full gap-3">
                                        <Button
                                            onClick={handleFinalConfirm}
                                            className="w-full h-14 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-sm tracking-wide shadow-lg shadow-red-600/20 flex items-center justify-center gap-2 border-none"
                                        >
                                            <UserMinus size={18} />
                                            SÍ, DESVINCULAR AHORA
                                        </Button>
                                        
                                        <Button
                                            variant="ghost"
                                            onClick={onClose}
                                            className="w-full h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black text-sm tracking-wide"
                                        >
                                            NO, NO ESTOY SEGURO
                                        </Button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                        
                        {/* Progress Dots */}
                        <div className="mt-8 flex justify-center gap-2">
                            <div className={`h-1.5 rounded-full transition-all duration-300 ${step === 1 ? 'w-8 bg-amber-500' : 'w-2 bg-slate-200 dark:bg-slate-700'}`} />
                            <div className={`h-1.5 rounded-full transition-all duration-300 ${step === 2 ? 'w-8 bg-red-500' : 'w-2 bg-slate-200 dark:bg-slate-700'}`} />
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}

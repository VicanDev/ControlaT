import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { setMonth, setYear, getYear, getMonth } from 'date-fns'

interface MonthYearPickerProps {
    isOpen: boolean
    onClose: () => void
    currentDate: Date
    onSelect: (date: Date) => void
}

export function MonthYearPicker({ isOpen, onClose, currentDate, onSelect }: MonthYearPickerProps) {
    const [viewYear, setViewYear] = useState(getYear(currentDate))
    const currentMonth = getMonth(currentDate)

    const months = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ]

    const handleMonthSelect = (monthIndex: number) => {
        const newDate = setMonth(setYear(currentDate, viewYear), monthIndex)
        onSelect(newDate)
        onClose()
    }

    const changeYear = (delta: number) => {
        setViewYear(prev => prev + delta)
    }

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop for closing */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[9998] bg-black/40 backdrop-blur-[2px]"
                    />


                    {/* Picker Container - Centered Flex Layout */}
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-none">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            className="pointer-events-auto w-[340px] bg-white dark:bg-[#0f172a] backdrop-blur-3xl rounded-[3rem] shadow-[0_25px_70px_rgba(0,0,0,0.4)] dark:shadow-[0_25px_70px_rgba(0,0,0,0.8)] border border-gray-200 dark:border-white/20 p-7 overflow-hidden relative"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Supreme Background Blobs (Mesh Gradient Effect) */}
                            <div className="absolute top-0 left-0 w-32 h-32 bg-blue-500/10 blur-[50px] rounded-full -translate-x-1/2 -translate-y-1/2" />
                            <div className="absolute bottom-0 right-0 w-40 h-40 bg-indigo-500/10 blur-[60px] rounded-full translate-x-1/2 translate-y-1/2" />

                            <div className="relative z-10">
                                {/* Header: Year Selector */}
                                <div className="flex items-center justify-between mb-6">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); changeYear(-1); }}
                                        className="p-3 bg-slate-100/50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-700 rounded-2xl text-slate-600 dark:text-slate-300 transition-all active:scale-90 border border-transparent hover:border-blue-500/20 shadow-sm"
                                    >
                                        <ChevronLeft size={20} />
                                    </button>

                                    <div className="flex flex-col items-center">
                                        <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-[0.3em] mb-1">Seleccionar Año</span>
                                        <span className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter">
                                            {viewYear}
                                        </span>
                                    </div>

                                    <button
                                        onClick={(e) => { e.stopPropagation(); changeYear(1); }}
                                        className="p-3 bg-slate-100/50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-700 rounded-2xl text-slate-600 dark:text-slate-300 transition-all active:scale-90 border border-transparent hover:border-blue-500/20 shadow-sm"
                                    >
                                        <ChevronRight size={20} />
                                    </button>
                                </div>

                                {/* Months Grid */}
                                <div className="grid grid-cols-3 gap-3">
                                    {months.map((month, index) => {
                                        const isSelected = index === currentMonth && viewYear === getYear(currentDate)
                                        const isCurrentMonth = index === getMonth(new Date()) && viewYear === getYear(new Date())

                                        return (
                                            <button
                                                key={month}
                                                onClick={(e) => { e.stopPropagation(); handleMonthSelect(index); }}
                                                className={`
                                                    h-14 rounded-2xl text-xs font-black transition-all uppercase tracking-widest relative overflow-hidden group border
                                                    ${isSelected
                                                        ? 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-blue-500 shadow-[0_10px_25px_rgba(37,99,235,0.4)] scale-105 z-20'
                                                        : isCurrentMonth
                                                            ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 border-blue-200 dark:border-blue-700'
                                                            : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-white border-gray-100 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700 shadow-sm'
                                                    }
                                                `}
                                            >
                                                <span className="relative z-10">{month.substring(0, 3)}</span>
                                                {/* Hover Glow Effect */}
                                                {!isSelected && (
                                                    <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/0 via-blue-500/0 to-blue-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                )}
                                                {isSelected && (
                                                    <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent pointer-events-none" />
                                                )}
                                            </button>
                                        )
                                    })}
                                </div>

                                {/* Footer Quick Action */}
                                <div className="mt-7 pt-5 border-t border-slate-200/50 dark:border-white/10">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onSelect(new Date()); onClose(); }}
                                        className="w-full py-3.5 text-xs font-black uppercase tracking-[0.2em] text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/10 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white rounded-2xl transition-all duration-300 shadow-sm hover:shadow-lg active:scale-[0.98] border border-blue-600/20"
                                    >
                                        Volver a Hoy
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>,
        document.body
    )
}

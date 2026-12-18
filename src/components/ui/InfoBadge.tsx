import { useState } from 'react'
import { Info, Sparkles, type LucideIcon } from 'lucide-react'
import { Modal } from './Modal'

interface InfoBadgeProps {
    title: string
    description: string
    bulletPoints?: string[]
    icon?: LucideIcon
    className?: string
}

export function InfoBadge({ title, description, bulletPoints, icon: Icon = Info, className = "" }: InfoBadgeProps) {
    const [isOpen, setIsOpen] = useState(false)

    return (
        <>
            <button
                onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setIsOpen(true)
                }}
                className={`group relative flex items-center justify-center w-6 h-6 rounded-full bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 transition-all duration-300 active:scale-90 shadow-sm hover:shadow-blue-500/20 ${className}`}
                title="Información"
            >
                <Icon size={14} className="group-hover:rotate-12 transition-transform" />
                <span className="absolute inset-0 rounded-full animate-ping bg-blue-500/5 group-hover:bg-blue-500/10 pointer-events-none" />
            </button>

            <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title={title}>
                <div className="space-y-6 py-2">
                    {/* Header Icon */}
                    <div className="flex justify-center">
                        <div className="w-20 h-20 rounded-[2rem] bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-xl shadow-blue-500/20 animate-in zoom-in-50 duration-500">
                            <Icon size={40} strokeWidth={2.5} />
                        </div>
                    </div>

                    {/* Description */}
                    <div className="text-center space-y-3">
                        <h4 className="text-lg font-black text-gray-900 dark:text-white flex items-center justify-center gap-2">
                            ¿Para qué sirve este panel?
                            <Sparkles size={18} className="text-amber-500" />
                        </h4>
                        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed px-2">
                            {description}
                        </p>
                    </div>

                    {/* Bullet Points */}
                    {bulletPoints && bulletPoints.length > 0 && (
                        <div className="bg-blue-50 dark:bg-blue-900/10 rounded-2xl p-4 border border-blue-100 dark:border-blue-800/30">
                            <h5 className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-3 px-1">
                                Características Clave
                            </h5>
                            <ul className="space-y-3">
                                {bulletPoints.map((point, index) => (
                                    <li key={index} className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-300 font-medium leading-tight">
                                        <div className="shrink-0 w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5" />
                                        {point}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {/* Footer Button */}
                    <button
                        onClick={() => setIsOpen(false)}
                        className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold py-4 rounded-2xl hover:opacity-90 transition-all active:scale-[0.98] shadow-lg shadow-black/5 dark:shadow-white/5"
                    >
                        Entendido
                    </button>
                </div>
            </Modal>
        </>
    )
}

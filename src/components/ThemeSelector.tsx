import { useTheme, type AccentColor } from '../context/ThemeContext'
import { Check, Palette } from 'lucide-react'
import { Modal } from './ui/Modal'
import { useState } from 'react'

export function ThemeSelector({ variant = 'default' }: { variant?: 'default' | 'colorful' }) {
    const { accent, setAccent } = useTheme()
    const [isOpen, setIsOpen] = useState(false)

    const colors: { id: AccentColor; label: string; bg: string }[] = [
        { id: 'blue', label: 'Azul Corporativo', bg: 'bg-blue-500' },
        { id: 'purple', label: 'Morado Premium', bg: 'bg-purple-500' },
        { id: 'emerald', label: 'Verde Finanzas', bg: 'bg-emerald-500' },
        { id: 'rose', label: 'Rosa Vital', bg: 'bg-rose-500' },
        { id: 'amber', label: 'Dorado Lujo', bg: 'bg-amber-500' },
        { id: 'cyan', label: 'Cyan Futuro', bg: 'bg-cyan-500' },
    ]

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className={`w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90 shadow-sm hover:shadow-md hover:-translate-y-0.5 ${
                    variant === 'colorful'
                        ? 'bg-purple-50/80 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border border-purple-200/50 dark:border-purple-800/30 hover:bg-purple-100 dark:hover:bg-purple-900/30'
                        : 'bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 text-gray-400 dark:text-gray-500 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-white dark:hover:bg-slate-700 hover:border-purple-500/30 dark:hover:border-purple-400/30'
                }`}
                title="Personalizar Tema"
            >
                <Palette size={18} />
            </button>

            <Modal
                title="Personalizar Experiencia"
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
            >
                <div className="p-2 space-y-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-slate-500 px-2">Color de Acento</p>
                    <div className="grid grid-cols-2 gap-3">
                        {colors.map((color) => (
                            <button
                                key={color.id}
                                onClick={() => setAccent(color.id)}
                                className={`flex items-center gap-3 p-3 rounded-2xl border-2 transition-all group ${accent === color.id
                                    ? 'border-purple-600/50 bg-purple-50/30 dark:bg-purple-900/10'
                                    : 'border-transparent hover:bg-gray-50 dark:hover:bg-slate-800'
                                    }`}
                            >
                                <div className={`w-9 h-9 rounded-xl ${color.bg} flex items-center justify-center text-white shadow-lg transition-transform group-hover:scale-110`}>
                                    {accent === color.id && <Check size={16} className="text-white" />}
                                </div>
                                <span className={`font-bold text-sm transition-colors ${accent === color.id ? 'text-purple-700 dark:text-purple-400' : 'text-gray-600 dark:text-gray-400'}`}>
                                    {color.label}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </Modal>
        </>
    )
}

import { usePrivacy } from '../context/PrivacyContext'
import { Eye, EyeOff } from 'lucide-react'

export function PrivacyToggle({ variant = 'default' }: { variant?: 'default' | 'colorful' }) {
    const { isPrivacyEnabled, togglePrivacy } = usePrivacy()

    return (
        <button
            onClick={togglePrivacy}
            className={`w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90 shadow-sm hover:shadow-md hover:-translate-y-0.5 ${
                variant === 'colorful'
                    ? 'bg-emerald-50/80 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/30'
                    : 'bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 text-gray-400 dark:text-gray-500 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-white dark:hover:bg-slate-700 hover:border-emerald-500/30 dark:hover:border-emerald-400/30'
            }`}
            title={isPrivacyEnabled ? "Mostrar montos" : "Ocultar montos"}
        >
            {isPrivacyEnabled ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
    )
}

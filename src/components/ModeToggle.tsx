import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'

export function ModeToggle({ variant = 'default' }: { variant?: 'default' | 'colorful' }) {
    const { toggleTheme } = useTheme()

    return (
        <button
            onClick={toggleTheme}
            className={`w-9 h-9 flex items-center justify-center rounded-full transition-all active:scale-90 shadow-sm hover:shadow-md hover:-translate-y-0.5 relative ${
                variant === 'colorful'
                    ? 'bg-amber-50/80 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/30 hover:bg-amber-100 dark:hover:bg-amber-900/30'
                    : 'bg-white dark:bg-slate-800 border border-gray-100 dark:border-white/5 text-gray-400 dark:text-gray-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-white dark:hover:bg-slate-700 hover:border-amber-500/30 dark:hover:border-amber-400/30'
            }`}
        >
            <Sun className="h-[1.1rem] w-[1.1rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-[1.1rem] w-[1.1rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            <span className="sr-only">Toggle theme</span>
        </button>
    )
}

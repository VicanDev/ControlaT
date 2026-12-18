import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps {
    children: ReactNode
    className?: string
    padding?: 'none' | 'sm' | 'md' | 'lg'
}

/**
 * UI-Next: Base Card
 * Superficie elevada estandarizada para el nuevo lenguaje visual.
 * Mantiene tokens existentes pero ajusta redondeo y sombras para ser más limpio.
 */
export function Card({ children, className, padding = 'md' }: CardProps) {
    const paddings = {
        none: '',
        sm: 'p-3',
        md: 'p-4 sm:p-5',
        lg: 'p-6 sm:p-8'
    }

    return (
        <div 
            className={cn(
                "bg-white dark:bg-slate-900 border border-gray-100 dark:border-white/5 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.1)] overflow-hidden",
                paddings[padding],
                className
            )}
        >
            {children}
        </div>
    )
}

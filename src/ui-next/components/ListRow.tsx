import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ListRowProps {
    title: string | ReactNode
    subtitle?: ReactNode
    amount?: ReactNode
    icon?: ReactNode
    rightAccessory?: ReactNode
    /** Si es false, no se muestra la flecha aunque haya onClick (p. ej. otro accesorio propio). */
    showDisclosure?: boolean
    /** Falso en filas con swipe horizontal: evita translate/scale que compiten con el gesto. */
    hoverLift?: boolean
    onClick?: () => void
    isActive?: boolean
    className?: string
}

/**
 * UI-Next: ListRow
 * Item de lista estándar, optimizado para transacciones y cuentas.
 */
export function ListRow({
    title,
    subtitle,
    amount,
    icon,
    rightAccessory,
    showDisclosure = true,
    hoverLift = true,
    onClick,
    isActive,
    className,
}: ListRowProps) {
    const disclosureVisible = Boolean(onClick && showDisclosure && !rightAccessory)
    const lift = Boolean(onClick && hoverLift)
    return (
        <div 
            onClick={onClick}
            className={cn(
                "group px-4 py-3.5 flex items-center gap-4 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-gray-100 dark:border-white/5 transition-all duration-300 relative overflow-hidden",
                onClick && (lift ? "cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:scale-95" : "cursor-pointer hover:shadow-md"),
                isActive ? "ring-2 ring-primary-500/30" : "",
                className
            )}
        >
            {icon && (
                <div className={cn(
                    "flex-shrink-0 h-11 w-11 rounded-2xl flex items-center justify-center bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-white/5 transition-transform duration-300 shadow-sm",
                    lift && "group-hover:scale-110",
                )}>
                    {icon}
                </div>
            )}
            
            <div className="flex-1 min-w-0 pr-2">
                <div className="flex items-start justify-between">
                    <div className="font-bold text-[15px] tracking-tight text-gray-900 dark:text-white truncate">
                        {title}
                    </div>
                    {amount && (
                        <div className="ml-2 flex-shrink-0 font-black tracking-tighter">
                            {amount}
                        </div>
                    )}
                </div>
                {subtitle && (
                    <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                        {subtitle}
                    </div>
                )}
            </div>
            
            {rightAccessory && (
                <div className="flex-shrink-0">
                    {rightAccessory}
                </div>
            )}

            {disclosureVisible && (
                <div
                    className="flex-shrink-0 pointer-events-none"
                    aria-hidden
                >
                    <ChevronRight
                        size={18}
                        strokeWidth={2.25}
                        className={cn(
                            'text-gray-300 dark:text-gray-600 transition-transform duration-300',
                            'group-hover:text-primary-500/90 dark:group-hover:text-primary-400/80',
                            isActive && 'rotate-90 text-primary-600 dark:text-primary-400'
                        )}
                    />
                </div>
            )}
        </div>
    )
}

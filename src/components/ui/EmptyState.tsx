// =====================================================
// Empty State Component
// Estados vacíos mejorados para mejor UX
// =====================================================

import type { LucideIcon } from 'lucide-react'
import { Button } from './Button'

interface EmptyStateProps {
    icon: LucideIcon
    title: string
    description: string
    actionLabel?: string
    onAction?: () => void
    color?: 'emerald' | 'blue' | 'purple' | 'amber' | 'pink' | 'slate'
}

const colorClasses = {
    emerald: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400',
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
    amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
    pink: 'bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-400',
    slate: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400',
}

export function EmptyState({
    icon: Icon,
    title,
    description,
    actionLabel,
    onAction,
    color = 'slate'
}: EmptyStateProps) {
    return (
        <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
            {/* Animated Icon Container */}
            <div className={`
                w-20 h-20 rounded-2xl ${colorClasses[color]}
                flex items-center justify-center mb-6
                transition-transform hover:scale-105
            `}>
                <Icon size={36} strokeWidth={1.5} />
            </div>

            {/* Text */}
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                {title}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mb-6">
                {description}
            </p>

            {/* Action Button */}
            {actionLabel && onAction && (
                <Button
                    onClick={onAction}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                    {actionLabel}
                </Button>
            )}
        </div>
    )
}

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { WorldSwitchButton } from '@/components/world/WorldSwitchButton'
import { useAccountFamilyIds } from '@/hooks/useJointAccount'
import { useProfile } from '@/context/ProfileContext'

interface ScreenHeaderProps {
    title: ReactNode
    subtitle?: string
    icon?: ReactNode
    actions?: ReactNode
    className?: string
    showBack?: boolean
}

/**
 * UI-Next: ScreenHeader
 * Cabecera estándar para pantallas en el nuevo diseño.
 */
export function ScreenHeader({ title, subtitle, icon, actions, className, showBack = false }: ScreenHeaderProps) {
    const navigate = useNavigate()
    const { profile } = useProfile()
    const { data: familyIds } = useAccountFamilyIds(profile?.id)
    const isLinked = familyIds && familyIds.length > 1

    return (
        <div className={cn("flex flex-col gap-1 mb-6", className)}>
            <div className="flex justify-between items-start gap-3 sm:gap-4">
                <div className="flex min-w-0 flex-1 items-start gap-2 sm:gap-3">
                    {showBack && (
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="mt-0.5 shrink-0 p-2 -ml-2 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800"
                        >
                            <ChevronLeft size={24} />
                        </button>
                    )}
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex flex-nowrap sm:flex-wrap items-center gap-2">
                            {icon && (
                                <div className="shrink-0 p-1.5 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded-xl">
                                    {icon}
                                </div>
                            )}
                            <span className="min-w-0 break-words">{title}</span>
                        </h1>
                        {subtitle && (
                            <p className="text-gray-400 dark:text-gray-500 text-sm mt-0.5 break-words">
                                {subtitle}
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex shrink-0 items-start gap-2 pt-0.5">
                    {actions}
                    {!isLinked && <WorldSwitchButton />}
                </div>
            </div>
        </div>
    )
}

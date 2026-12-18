import { usePrivacy } from '../../context/PrivacyContext'
import { cn } from '../../lib/utils'

interface PrivacyMaskProps {
    children: React.ReactNode
    className?: string
}

export function PrivacyMask({ children, className }: PrivacyMaskProps) {
    const { isPrivacyEnabled } = usePrivacy()

    return (
        <span
            translate="no"
            className={cn(
                "transition-all duration-300 notranslate",
                isPrivacyEnabled && "blur-sm select-none",
                className
            )}>
            {children}
        </span>
    )
}

import { icons } from 'lucide-react'
import { ArrowUpRight, ArrowDownRight, HelpCircle } from 'lucide-react'

interface CategoryIconProps {
    iconName?: string
    type?: 'income' | 'expense'
    size?: number
    className?: string
}

export function CategoryIcon({ iconName, type = 'expense', size = 20, className = '' }: CategoryIconProps) {
    // 1. If no iconName, return default arrow based on type
    if (!iconName) {
        return type === 'income'
            ? <ArrowUpRight size={size} className={className} />
            : <ArrowDownRight size={size} className={className} />
    }

    // 2. Check if it's an Emoji (simple heuristic: generic non-latin regex or short length)
    // Most user "icon" fields might be emojis if they typed them.
    const isEmoji = /\p{Extended_Pictographic}/u.test(iconName)

    if (isEmoji) {
        return <span style={{ fontSize: size }} className={className}>{iconName}</span>
    }

    // 3. Check if it's a valid Lucide icon
    // Lucide imports are PascalCase (e.g. "ShoppingBag"). 
    // Sometimes DB has "shopping-bag". We need to handle that if needed, but assuming direct match for now.
    const LucideIcon = (icons as any)[iconName] || (icons as any)[iconName.charAt(0).toUpperCase() + iconName.slice(1)]

    if (LucideIcon) {
        return <LucideIcon size={size} className={className} />
    }

    // 4. Fallback
    return <HelpCircle size={size} className={className} />
}

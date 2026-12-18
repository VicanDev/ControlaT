// =====================================================
// Animated Card Wrapper
// Card component con animaciones premium
// =====================================================

import type { ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'framer-motion'
import { fadeIn, scaleIn, slideUp } from '../../utils/animations'
import { usePrefersReducedMotion } from '../../hooks/useResponsive'

interface AnimatedCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
    children: ReactNode
    variant?: 'fadeIn' | 'scaleIn' | 'slideUp'
    delay?: number
    className?: string
}

export function AnimatedCard({
    children,
    variant = 'fadeIn',
    delay = 0,
    className = '',
    ...props
}: AnimatedCardProps) {
    const prefersReducedMotion = usePrefersReducedMotion()

    const variants = {
        fadeIn,
        scaleIn,
        slideUp
    }

    if (prefersReducedMotion) {
        return <div className={className}>{children}</div>
    }

    return (
        <motion.div
            variants={variants[variant]}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={{ delay }}
            className={className}
            {...props}
        >
            {children}
        </motion.div>
    )
}

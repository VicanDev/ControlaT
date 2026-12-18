// =====================================================
// Animation Utilities - Framer Motion
// Variantes reutilizables para animaciones premium
// =====================================================

import type { Variants } from 'framer-motion'

/**
 * Fade in animation
 */
export const fadeIn: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { duration: 0.3, ease: 'easeOut' }
    },
    exit: {
        opacity: 0,
        transition: { duration: 0.2 }
    }
}

/**
 * Slide up animation
 */
export const slideUp: Variants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
        y: 0,
        opacity: 1,
        transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }
    },
    exit: {
        y: -20,
        opacity: 0,
        transition: { duration: 0.2 }
    }
}

/**
 * Slide in from right (for modals)
 */
export const slideInRight: Variants = {
    hidden: { x: '100%', opacity: 0 },
    visible: {
        x: 0,
        opacity: 1,
        transition: { type: 'spring', damping: 25, stiffness: 200 }
    },
    exit: {
        x: '100%',
        opacity: 0,
        transition: { duration: 0.2 }
    }
}

/**
 * Scale in animation (for cards, modals)
 */
export const scaleIn: Variants = {
    hidden: { scale: 0.95, opacity: 0 },
    visible: {
        scale: 1,
        opacity: 1,
        transition: {
            duration: 0.3,
            ease: [0.25, 0.1, 0.25, 1]
        }
    },
    exit: {
        scale: 0.95,
        opacity: 0,
        transition: { duration: 0.2 }
    }
}

/**
 * Stagger children animation (for lists)
 */
export const staggerContainer: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: 0.05
        }
    }
}

export const staggerItem: Variants = {
    hidden: { y: 10, opacity: 0 },
    visible: {
        y: 0,
        opacity: 1,
        transition: { duration: 0.3 }
    }
}

/**
 * Backdrop animation (for modal overlays)
 */
export const backdropVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { duration: 0.2 }
    },
    exit: {
        opacity: 0,
        transition: { duration: 0.2 }
    }
}

/**
 * Smooth hover scale
 */
export const hoverScale = {
    scale: 1.02,
    transition: { duration: 0.2 }
}

/**
 * Tap scale
 */
export const tapScale = {
    scale: 0.98
}

/**
 * Config para reduced motion
 */
export const getAnimationConfig = (prefersReducedMotion: boolean) => {
    if (prefersReducedMotion) {
        return {
            initial: false,
            animate: false,
            exit: false,
            transition: { duration: 0 }
        }
    }
    return {}
}

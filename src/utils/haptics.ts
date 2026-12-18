// =====================================================
// CONTROLAT - Haptic Feedback Utility
// Provides tactile feedback on mobile devices
// =====================================================

type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning'

const patterns: Record<HapticType, number[]> = {
    light: [10],
    medium: [25],
    heavy: [50],
    success: [10, 50, 10],
    error: [50, 100, 50],
    warning: [30, 50, 30],
}

/**
 * Triggers haptic feedback on supported devices
 * Falls back silently on unsupported devices
 */
export function haptic(type: HapticType = 'light'): void {
    // Check if vibration API is available
    if (!('vibrate' in navigator)) return

    try {
        navigator.vibrate(patterns[type])
    } catch (error) {
        // Silently fail on unsupported devices
        console.debug('Haptic feedback not supported:', error)
    }
}

/**
 * Haptic feedback for common actions
 */
export const haptics = {
    /** Light tap feedback */
    tap: () => haptic('light'),

    /** Medium feedback for important actions */
    impact: () => haptic('medium'),

    /** Strong feedback for confirmations */
    heavy: () => haptic('heavy'),

    /** Success feedback (save, complete) */
    success: () => haptic('success'),

    /** Error feedback */
    error: () => haptic('error'),

    /** Warning feedback */
    warning: () => haptic('warning'),
}

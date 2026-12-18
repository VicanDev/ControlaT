// =====================================================
// CONTROLAT - usePullToRefresh Hook
// Enables pull-to-refresh gesture on mobile devices
// =====================================================

import { useState, useRef, useCallback } from 'react'

interface UsePullToRefreshOptions {
    onRefresh: () => Promise<void>
    threshold?: number // Distance in pixels to trigger refresh
}

interface UsePullToRefreshReturn {
    isPulling: boolean
    isRefreshing: boolean
    pullDistance: number
    handlers: {
        onTouchStart: (e: React.TouchEvent) => void
        onTouchMove: (e: React.TouchEvent) => void
        onTouchEnd: () => void
    }
}

export function usePullToRefresh({
    onRefresh,
    threshold = 80
}: UsePullToRefreshOptions): UsePullToRefreshReturn {
    const [isPulling, setIsPulling] = useState(false)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [pullDistance, setPullDistance] = useState(0)
    const startY = useRef(0)
    const currentY = useRef(0)

    const onTouchStart = useCallback((e: React.TouchEvent) => {
        // Only enable if scrolled to top
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop
        if (scrollTop > 0) return

        startY.current = e.touches[0].clientY
        setIsPulling(true)
    }, [])

    const onTouchMove = useCallback((e: React.TouchEvent) => {
        if (!isPulling || isRefreshing) return

        currentY.current = e.touches[0].clientY
        const distance = Math.max(0, currentY.current - startY.current)

        // Apply resistance (pull feels like rubber band)
        const resistedDistance = Math.min(distance * 0.5, 120)
        setPullDistance(resistedDistance)
    }, [isPulling, isRefreshing])

    const onTouchEnd = useCallback(async () => {
        if (!isPulling) return
        setIsPulling(false)

        if (pullDistance >= threshold && !isRefreshing) {
            setIsRefreshing(true)
            try {
                await onRefresh()
            } finally {
                setIsRefreshing(false)
                setPullDistance(0)
            }
        } else {
            setPullDistance(0)
        }
    }, [isPulling, pullDistance, threshold, isRefreshing, onRefresh])

    return {
        isPulling,
        isRefreshing,
        pullDistance,
        handlers: {
            onTouchStart,
            onTouchMove,
            onTouchEnd
        }
    }
}

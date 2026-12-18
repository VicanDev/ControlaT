import { useCallback, useRef } from 'react'

interface Position {
    x: number
    y: number
}

/**
 * Persiste la posición de un elemento arrastrable en localStorage.
 * Usa una ref para el valor actual (sin re-renders) y solo escribe a
 * localStorage al soltar (onDragEnd), evitando escrituras síncronas
 * continuas que bloquean el hilo en iOS/Safari.
 *
 * @param storageKey - Clave única en localStorage para este botón
 * @returns { initialPosition, onDragEnd }
 */
export function useDraggablePosition(storageKey: string) {
    const readSaved = (): Position => {
        try {
            const raw = localStorage.getItem(storageKey)
            if (raw) return JSON.parse(raw) as Position
        } catch { /* ignore */ }
        return { x: 0, y: 0 }
    }

    // Sólo para leer el valor inicial — no necesitamos state (evita re-renders)
    const initialPosition = useRef<Position>(readSaved())

    const onDragEnd = useCallback((_: unknown, info: { offset: { x: number; y: number } }) => {
        const prev = readSaved()
        const next: Position = {
            x: prev.x + info.offset.x,
            y: prev.y + info.offset.y,
        }
        try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* ignore */ }
        initialPosition.current = next
    }, [storageKey])

    return { initialPosition: initialPosition.current, onDragEnd }
}

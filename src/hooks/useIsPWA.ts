import { useState, useEffect } from 'react'
import { isPwaOrTwaClient } from '../utils/isPwaOrTwaClient'

export function useIsPWA() {
    // 🚀 Synchronous initial check to prevent Flash of Web Content
    // This runs BEFORE the first render, unlike useEffect which runs after.
    const getInitialState = () => isPwaOrTwaClient()

    const [isPWA, setIsPWA] = useState(getInitialState)

    useEffect(() => {
        const sync = () => setIsPWA(isPwaOrTwaClient())
        sync()

        const modes = ['standalone', 'fullscreen'] as const
        const mqs = modes.map((m) => window.matchMedia(`(display-mode: ${m})`))
        const onDisplayModeChange = () => sync()
        mqs.forEach((mq) => {
            try {
                mq.addEventListener('change', onDisplayModeChange)
            } catch {
                mq.addListener(onDisplayModeChange)
            }
        })

        return () => {
            mqs.forEach((mq) => {
                try {
                    mq.removeEventListener('change', onDisplayModeChange)
                } catch {
                    mq.removeListener(onDisplayModeChange)
                }
            })
        }
    }, [])

    return isPWA
}

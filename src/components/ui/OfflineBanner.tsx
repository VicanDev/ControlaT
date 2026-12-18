import { useState, useEffect } from 'react'
import { WifiOff, Wifi } from 'lucide-react'

export function OfflineBanner() {
    const [isOffline, setIsOffline] = useState(!navigator.onLine)
    const [showBackOnline, setShowBackOnline] = useState(false)

    useEffect(() => {
        const handleOffline = () => setIsOffline(true)
        const handleOnline = () => {
            setIsOffline(false)
            setShowBackOnline(true)
            setTimeout(() => setShowBackOnline(false), 3000)
        }

        window.addEventListener('offline', handleOffline)
        window.addEventListener('online', handleOnline)

        return () => {
            window.removeEventListener('offline', handleOffline)
            window.removeEventListener('online', handleOnline)
        }
    }, [])

    if (isOffline) {
        return (
            <div className="fixed bottom-0 left-0 right-0 z-50 bg-gray-900 dark:bg-slate-950 text-white p-3 flex items-center justify-center gap-2 animate-in slide-in-from-bottom-5">
                <WifiOff size={18} className="text-red-400" />
                <span className="text-sm font-medium">Estás desconectado. Los cambios se guardarán cuando vuelvas.</span>
            </div>
        )
    }

    if (showBackOnline) {
        return (
            <div className="fixed bottom-0 left-0 right-0 z-50 bg-emerald-600 text-white p-3 flex items-center justify-center gap-2 animate-in slide-in-from-bottom-5 fade-out duration-1000">
                <Wifi size={18} />
                <span className="text-sm font-medium">¡Conexión restablecida!</span>
            </div>
        )
    }

    return null
}

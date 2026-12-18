import { useState, useEffect } from 'react'
import { useOfflineSync } from '../../hooks/useOfflineSync'
import { SyncReviewModal } from '../offline/SyncReviewModal'

export function GlobalSyncReviewHost() {
    const [isOpen, setIsOpen] = useState(false)
    const offlineSync = useOfflineSync()

    // Show toast when auto-sync completes
    useEffect(() => {
        if (offlineSync.lastAutoSyncCount > 0) {
            window.dispatchEvent(new CustomEvent('show-toast', {
                detail: {
                    message: `✅ ${offlineSync.lastAutoSyncCount} movimiento${offlineSync.lastAutoSyncCount !== 1 ? 's' : ''} offline sincronizado${offlineSync.lastAutoSyncCount !== 1 ? 's' : ''} correctamente`,
                    type: 'success'
                }
            }))
        }
    }, [offlineSync.lastAutoSyncCount])

    // Event listener to open modal from anywhere (e.g. OfflinePendingBadge)
    useEffect(() => {
        const handleOpen = () => setIsOpen(true)
        window.addEventListener('open-sync-review', handleOpen)
        return () => window.removeEventListener('open-sync-review', handleOpen)
    }, [])

    return (
        <>
            {isOpen && (
                <SyncReviewModal
                    queue={offlineSync.reviewQueue}
                    onClose={() => setIsOpen(false)}
                    sync={offlineSync}
                />
            )}
        </>
    )
}

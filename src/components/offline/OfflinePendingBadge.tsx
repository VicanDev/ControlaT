import { CloudUpload, WifiOff } from 'lucide-react'
import { useOfflineSync } from '../../hooks/useOfflineSync'

/**
 * Small badge shown in the app header/nav when there are offline transactions
 * waiting to be reviewed and synced. Tapping it opens the SyncReviewModal globally.
 */
export function OfflinePendingBadge() {
    const offlineSync = useOfflineSync()
    const count = offlineSync.totalPending

    if (count === 0) return null

    return (
        <button
            onClick={() => window.dispatchEvent(new CustomEvent('open-sync-review'))}
            type="button"
            aria-label={`${count} movimiento${count !== 1 ? 's' : ''} por sincronizar`}
            className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-amber-700 dark:text-amber-400 text-xs font-bold transition-all hover:bg-amber-100 dark:hover:bg-amber-900/30 active:scale-95"
        >
            <WifiOff size={12} />
            <span className="hidden sm:inline">Sin sincronizar</span>
            <span className="flex items-center justify-center w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black">
                {count}
            </span>
            <CloudUpload size={12} className="opacity-60" />
        </button>
    )
}

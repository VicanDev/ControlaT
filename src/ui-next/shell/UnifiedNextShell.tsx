import { Outlet, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { FloatingActionMenu } from '@/components/dashboard/FloatingActionMenu'
import { useReadOnlyPremiumAccess } from '@/hooks/useReadOnlyPremiumAccess'
import { useAppShortcut } from '@/hooks/useAppShortcut'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { OfflinePendingBadge } from '@/components/offline/OfflinePendingBadge'
import { SidebarNavNext } from './SidebarNavNext'
import NextMobileShell from './NextMobileShell'
import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'

export function UnifiedNextShell() {
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768)

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768)
        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    // MANTENER LA VERSIÓN MÓVIL INTACTA:
    // Si es móvil, delegamos totalmente en el componente existente que el usuario considera "perfecto".
    if (isMobile) {
        return <NextMobileShell />
    }

    // VERSIÓN DE ESCRITORIO (MODERNA):
    return <NextDesktopShell />
}

function NextDesktopShell() {
    useAppShortcut()
    const location = useLocation()
    const isAdminRoute = location.pathname.startsWith('/admin')
    const { readOnlyPremium } = useReadOnlyPremiumAccess()

    return (
        <div className="h-[100dvh] flex bg-gray-50 dark:bg-slate-950 overflow-hidden">
            {/* Sidebar Desktop */}
            {!isAdminRoute && <SidebarNavNext />}

            {/* Main Area */}
            <main className="flex-1 flex flex-col min-w-0 bg-transparent relative overflow-hidden">
                {/* Top Desktop Bar (Optional, for search/notifications) */}
                <header className={cn(
                    "h-16 flex items-center justify-between px-8 border-b border-gray-200/50 dark:border-white/5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl z-30 sticky top-0",
                    isAdminRoute && "hidden"
                )}>
                    <div className="flex items-center gap-4">
                        {/* Título de ruta eliminado por redundancia con el diseño de cabeceras integradas */}
                    </div>
                    <div className="flex items-center gap-4">
                        <OfflinePendingBadge />
                        <div className="h-8 w-px bg-gray-200 dark:bg-slate-800" />
                        <div className="flex items-center gap-4">
                             {/* Acciones rápidas podrías ir aquí */}
                        </div>
                    </div>
                </header>

                {/* Content Area */}
                <div id="app-main-scroll" className="flex-1 overflow-y-auto scroll-smooth">
                    {readOnlyPremium && !isAdminRoute && (
                        <div className="sticky top-0 z-20 border-b border-sky-200/80 bg-sky-50/95 px-3 py-2 text-center text-[11px] font-medium text-sky-900 backdrop-blur-sm dark:border-sky-800/60 dark:bg-sky-950/90 dark:text-sky-100">
                            <BookOpen className="inline-block h-3.5 w-3.5 mr-1 align-text-bottom opacity-90" />
                            Modo solo lectura: puedes revisar datos de cuando eras Premium. Renueva en controla-t.vercel.app
                        </div>
                    )}
                    
                    <OfflineBanner />

                    <div className={cn(
                        "mx-auto w-full max-w-7xl pt-8 px-8 pb-12",
                        isAdminRoute && "max-w-none pt-4"
                    )}>
                        <Outlet />
                    </div>
                </div>

                {/* Desktop FAB (Reutilizado) */}
                {!isAdminRoute && (
                    <div className="absolute bottom-8 right-8 z-50">
                        <FloatingActionMenu
                            onAddTransaction={() => window.dispatchEvent(new CustomEvent('open-transaction-modal'))}
                            onTransfer={() => window.dispatchEvent(new CustomEvent('open-transfer-modal'))}
                        />
                    </div>
                )}
            </main>
        </div>
    )
}

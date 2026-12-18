import { Outlet, Link, useLocation } from 'react-router-dom'
import { Home, ArrowLeftRight, BarChart2, MoreHorizontal, BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FloatingActionMenu } from '@/components/dashboard/FloatingActionMenu'
import { useReadOnlyPremiumAccess } from '@/hooks/useReadOnlyPremiumAccess'
import { useAppShortcut } from '@/hooks/useAppShortcut'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { OfflinePendingBadge } from '@/components/offline/OfflinePendingBadge'
import { useWorld } from '@/context/WorldContext'

/** Rutas secundarias: el tab "Más" sigue activo al navegar a ellas desde el hub. */
function isMoreTabActive(pathname: string) {
    if (pathname.startsWith('/admin')) return true
    const roots = new Set([
        '/mas',
        '/help',
        '/funciones-y-planes',
        '/accounts',
        '/debts',
        '/calendar',
        '/subscriptions',
        '/recordatorios',
        '/budgets',
        '/taxes',
        '/goals',
        '/events',
        '/achievements',
        '/shopping',
        '/profile',
        '/joint-account',
    ])
    return roots.has(pathname)
}

/**
 * NextMobileShell
 * Shell base para el nuevo rediseño (UX/UI aislada).
 * Funciona como envoltura de las rutas existentes sin tocar la lógica.
 */
export default function NextMobileShell() {
    useAppShortcut()
    const location = useLocation()
    const { toWorldPath } = useWorld()
    const moreActive = isMoreTabActive(location.pathname)
    const reportsActive = location.pathname.startsWith('/reports') || location.pathname.startsWith('/joint/reports')
    const isAdminRoute = location.pathname.startsWith('/admin')
    const { readOnlyPremium } = useReadOnlyPremiumAccess()

    return (
        <div className="h-[100dvh] flex flex-col bg-gray-50 dark:bg-slate-950 overflow-hidden">
            {/* Scrollable Content Area: móvil estrecho; tablet/desktop más ancho; admin a ancho completo (sin tabs inferiores) */}
            <main
                id="app-main-scroll"
                className="flex-1 overflow-y-auto w-full relative bg-gray-50 dark:bg-slate-950 overscroll-y-contain"
            >
                {readOnlyPremium && !isAdminRoute && (
                    <div className="sticky top-0 z-20 border-b border-sky-200/80 bg-sky-50/95 px-3 py-2 text-center text-[11px] font-medium text-sky-900 backdrop-blur-sm dark:border-sky-800/60 dark:bg-sky-950/90 dark:text-sky-100">
                        <BookOpen className="inline-block h-3.5 w-3.5 mr-1 align-text-bottom opacity-90" />
                        Modo solo lectura: puedes revisar datos de cuando eras Premium. Para editar, renueva en{' '}
                        <span className="font-semibold">controla-t.vercel.app</span> desde el navegador.
                    </div>
                )}
                <div className="sticky top-0 z-[15] flex justify-end px-3">
                    <div className="flex items-center gap-2 py-2">
                        <OfflinePendingBadge />
                    </div>
                </div>
                <OfflineBanner />
                <div
                    className={cn(
                        'mx-auto min-h-0 w-full',
                        // Sin h-full: si no, el contenedor puede no extender el scroll y el último contenido queda bajo la barra fija.
                        isAdminRoute ? 'h-full max-w-[min(100%,1600px)] px-3 sm:px-6 pt-4 pb-6' : 'min-h-full',
                        !isAdminRoute &&
                            'max-w-md md:max-w-2xl lg:max-w-4xl px-4 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pb-[max(7.5rem,calc(4rem+env(safe-area-inset-bottom,0px)+1.75rem))]',
                    )}
                >
                    <Outlet />
                </div>
            </main>

            {!isAdminRoute && (
                <>
            {/* FAB: fixed bottom-right (no va dentro del nav; si no, queda un hueco vacío entre tabs) */}
            <FloatingActionMenu
                onAddTransaction={() => window.dispatchEvent(new CustomEvent('open-transaction-modal'))}
                onTransfer={() => window.dispatchEvent(new CustomEvent('open-transfer-modal'))}
            />

            <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-white/5 flex items-center pb-safe z-50 shadow-[0_-4px_24px_-8px_rgba(0,0,0,0.1)] dark:shadow-none">
                <Link 
                    to={toWorldPath('/vista-general')} 
                    className={cn(
                        "flex flex-1 flex-col items-center justify-center min-w-0 h-full transition-colors",
                        location.pathname === '/vista-general' || location.pathname === '/' || location.pathname === '/joint/vista-general' || location.pathname === '/joint'
                            ? "text-primary-600 dark:text-primary-400" 
                            : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                    )}
                >
                    <Home size={19} className={(location.pathname === '/vista-general' || location.pathname === '/' || location.pathname === '/joint/vista-general' || location.pathname === '/joint') ? "stroke-[2.5]" : "stroke-2"} />
                    <span className="text-[10px] mt-1 font-medium">Inicio</span>
                </Link>

                <Link 
                    to={toWorldPath('/transactions')} 
                    className={cn(
                        "flex flex-1 flex-col items-center justify-center min-w-0 h-full transition-colors",
                        location.pathname.startsWith('/transactions') || location.pathname.startsWith('/joint/transactions')
                            ? "text-primary-600 dark:text-primary-400" 
                            : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                    )}
                >
                    <ArrowLeftRight size={19} className={(location.pathname.startsWith('/transactions') || location.pathname.startsWith('/joint/transactions')) ? "stroke-[2.5]" : "stroke-2"} />
                    <span className="text-[10px] mt-1 font-medium">Transacciones</span>
                </Link>

                <Link
                    to={toWorldPath('/reports')}
                    className={cn(
                        "flex flex-1 flex-col items-center justify-center min-w-0 h-full transition-colors",
                        reportsActive
                            ? "text-primary-600 dark:text-primary-400"
                            : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                    )}
                >
                    <BarChart2 size={19} className={reportsActive ? "stroke-[2.5]" : "stroke-2"} />
                    <span className="text-[10px] mt-1 font-medium leading-tight text-center px-0.5">Actividad</span>
                </Link>

                <Link 
                    to={toWorldPath('/mas')} 
                    className={cn(
                        "flex flex-1 flex-col items-center justify-center min-w-0 h-full transition-colors",
                        moreActive
                            ? "text-primary-600 dark:text-primary-400" 
                            : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                    )}
                >
                    <MoreHorizontal size={19} className={moreActive ? "stroke-[2.5]" : "stroke-2"} />
                    <span className="text-[10px] mt-1 font-medium">Más</span>
                </Link>
            </nav>
                </>
            )}
        </div>
    )
}

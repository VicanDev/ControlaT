import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Plus, Search, ArrowLeftRight, Home, List, PieChart, Menu } from 'lucide-react'
import { APP_TITLE } from './titleMap'

const MAIN_TABS = ['/app/vista-general', '/app/transactions', '/app/reports'] as const

export function MobileAppChrome() {
  const loc = useLocation()
  const navigate = useNavigate()
  const title = APP_TITLE[loc.pathname] ?? 'ControlaT'

  const moreActive = loc.pathname.startsWith('/app') && !MAIN_TABS.includes(loc.pathname as (typeof MAIN_TABS)[number])

  return (
    <div className="relative flex flex-col min-h-[100dvh]">
      <header className="flex-shrink-0 flex items-center gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-ink-100/80 bg-ink-50/95 backdrop-blur-md z-20">
        <button
          type="button"
          onClick={() => navigate('/app/vista-general')}
          className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Ir a inicio"
        >
          <img src="/logo.png" alt="" className="w-9 h-9 object-contain" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold text-ink-900 truncate tracking-tight">{title}</h1>
        </div>
        <button
          type="button"
          className="p-2.5 rounded-xl text-ink-500 hover:bg-ink-100/80 active:scale-95 transition-transform"
          aria-label="Buscar"
          onClick={() => navigate('/app/demo/search')}
        >
          <Search size={22} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className="p-2.5 rounded-xl text-ink-500 hover:bg-ink-100/80 active:scale-95 transition-transform relative"
          aria-label="Notificaciones"
          onClick={() => navigate('/app/demo/notifications')}
        >
          <Bell size={22} strokeWidth={1.75} />
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent" />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 pb-32">
        <Outlet />
      </main>

      <div className="pointer-events-none absolute bottom-[calc(3.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex flex-col gap-2 items-end">
        <div className="pointer-events-auto flex flex-col gap-2 items-end">
          <button
            type="button"
            onClick={() => navigate('/app/demo/transfer')}
            className="flex items-center gap-2 pl-3 pr-2 py-2 rounded-2xl bg-white border border-ink-100 shadow-soft text-sm font-medium text-ink-700 active:scale-[0.98]"
          >
            <span>Transferir</span>
            <span className="w-9 h-9 rounded-xl bg-pink-500 text-white flex items-center justify-center">
              <ArrowLeftRight size={18} />
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/demo/chat')}
            className="flex items-center gap-2 pl-3 pr-2 py-2 rounded-2xl bg-white border border-ink-100 shadow-soft text-sm font-medium text-ink-700 active:scale-[0.98]"
          >
            <span>Asistente</span>
            <span className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center text-[10px] font-bold">IA</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => navigate('/app/demo/transaction')}
          className="pointer-events-auto w-14 h-14 rounded-full bg-accent text-white shadow-lg shadow-indigo-500/30 flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Nueva transacción"
        >
          <Plus size={28} strokeWidth={2.25} />
        </button>
      </div>

      <nav className="flex-shrink-0 bg-white/95 backdrop-blur-lg border-t border-ink-100 shadow-nav pb-[env(safe-area-inset-bottom)]">
        <div className="flex justify-around items-stretch h-14">
          <button
            type="button"
            onClick={() => navigate('/app/vista-general')}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              loc.pathname === '/app/vista-general' ? 'text-accent' : 'text-ink-400'
            }`}
          >
            <Home size={22} strokeWidth={loc.pathname === '/app/vista-general' ? 2.25 : 1.75} />
            Inicio
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/transactions')}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              loc.pathname === '/app/transactions' ? 'text-accent' : 'text-ink-400'
            }`}
          >
            <List size={22} strokeWidth={loc.pathname === '/app/transactions' ? 2.25 : 1.75} />
            Movim.
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/reports')}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              loc.pathname === '/app/reports' ? 'text-accent' : 'text-ink-400'
            }`}
          >
            <PieChart size={22} strokeWidth={loc.pathname === '/app/reports' ? 2.25 : 1.75} />
            Informes
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/more')}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              moreActive ? 'text-accent' : 'text-ink-400'
            }`}
          >
            <Menu size={22} strokeWidth={moreActive ? 2.25 : 1.75} />
            Más
          </button>
        </div>
      </nav>
    </div>
  )
}

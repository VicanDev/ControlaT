import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

type Item = { to: string; label: string; premium?: boolean }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Finanzas',
    items: [
      { to: '/app/accounts', label: 'Cuentas y tarjetas' },
      { to: '/app/debts', label: 'Deudas y préstamos' },
      { to: '/app/calendar', label: 'Calendario' },
      { to: '/app/subscriptions', label: 'Pagos recurrentes' },
      { to: '/app/recordatorios', label: 'Recordatorios' },
    ],
  },
  {
    title: 'Premium',
    items: [
      { to: '/app/budgets', label: 'Presupuestos', premium: true },
      { to: '/app/taxes', label: 'Impuestos', premium: true },
      { to: '/app/goals', label: 'Metas', premium: true },
      { to: '/app/events', label: 'Eventos', premium: true },
      { to: '/app/achievements', label: 'Logros y niveles', premium: true },
      { to: '/app/shopping', label: 'Lista de compras', premium: true },
      { to: '/app/joint-account', label: 'Cuenta mancomunada', premium: true },
    ],
  },
  {
    title: 'Cuenta y ayuda',
    items: [
      { to: '/app/help', label: 'Ayuda' },
      { to: '/app/funciones-planes', label: 'Funciones y planes' },
      { to: '/app/profile', label: 'Perfil y ajustes' },
      { to: '/app/success', label: 'Pantalla de éxito (post-compra)' },
      { to: '/premium', label: 'Planes (público)' },
    ],
  },
  {
    title: 'Piezas globales (demo)',
    items: [
      { to: '/app/demo/offline', label: 'Sin conexión' },
      { to: '/app/demo/sync', label: 'Sincronizar pendientes' },
      { to: '/app/demo/announcement', label: 'Anuncio' },
      { to: '/app/demo/tutorial', label: 'Tutorial' },
      { to: '/app/demo/backup', label: 'Respaldo' },
      { to: '/app/demo/theme', label: 'Tema y privacidad' },
      { to: '/app/demo/install', label: 'Instalar app' },
      { to: '/app/demo/premium', label: 'Modal planes' },
      { to: '/app/demo/referrals', label: 'Referidos' },
      { to: '/app/demo/subscription-alert', label: 'Alerta plan' },
    ],
  },
  {
    title: 'Administración',
    items: [
      { to: '/app/admin', label: 'Panel admin' },
      { to: '/app/admin/consents', label: 'Consentimientos' },
    ],
  },
]

export function MoreScreen() {
  return (
    <div className="px-4 py-4 space-y-6 pb-8">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-400 mb-2">{g.title}</p>
          <div className="rounded-2xl bg-white border border-ink-100/80 shadow-soft divide-y divide-ink-100/80 overflow-hidden">
            {g.items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between gap-2 px-4 py-3.5 active:bg-ink-50"
              >
                <span className="text-sm font-medium text-ink-800 flex items-center gap-2">
                  {item.label}
                  {item.premium && (
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Pro</span>
                  )}
                </span>
                <ChevronRight size={18} className="text-ink-300 flex-shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

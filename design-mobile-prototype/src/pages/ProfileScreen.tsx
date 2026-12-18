import { useState } from 'react'
import { Card, SectionLabel } from '../ui/Primitives'

const TABS = ['Perfil', 'Preferencias', 'Cuenta'] as const

export function ProfileScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Perfil')

  return (
    <div className="px-4 py-4 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center text-xl font-bold text-indigo-700">
          V
        </div>
        <div>
          <p className="font-bold text-ink-900">Usuario</p>
          <p className="text-xs text-ink-500">plan.libre@ejemplo.com</p>
        </div>
      </div>

      <div className="flex rounded-xl bg-ink-100/60 p-1">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition-colors ${
              tab === t ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Perfil' && (
        <Card className="space-y-3">
          <SectionLabel>Datos</SectionLabel>
          <label className="block text-xs font-medium text-ink-500">Nombre</label>
          <div className="h-11 rounded-xl border border-ink-200 bg-ink-50/50 px-3 flex items-center text-sm">Victor</div>
        </Card>
      )}

      {tab === 'Preferencias' && (
        <Card className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-sm text-ink-800">Moneda principal</span>
            <span className="text-sm font-medium text-ink-600">PEN</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-ink-800">Zona horaria</span>
            <span className="text-sm font-medium text-ink-600">America/Lima</span>
          </div>
        </Card>
      )}

      {tab === 'Cuenta' && (
        <Card className="space-y-3">
          <button type="button" className="w-full py-3 rounded-xl bg-ink-100 text-sm font-semibold text-ink-800">
            Cambiar contraseña
          </button>
          <button type="button" className="w-full py-3 rounded-xl border border-rose-200 text-sm font-semibold text-rose-700">
            Cerrar sesión
          </button>
        </Card>
      )}
    </div>
  )
}

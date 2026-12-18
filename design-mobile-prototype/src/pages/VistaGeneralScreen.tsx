import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Badge, SectionLabel, Money } from '../ui/Primitives'

const TABS = ['Resumen', 'Análisis', 'Compromisos'] as const

export function VistaGeneralScreen() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Resumen')
  const [scope, setScope] = useState<'personal' | 'familia'>('personal')

  return (
    <div className="px-4 py-4 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-ink-100/80 p-1">
          <button
            type="button"
            onClick={() => setScope('personal')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              scope === 'personal' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
            }`}
          >
            Personal
          </button>
          <button
            type="button"
            onClick={() => setScope('familia')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              scope === 'familia' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
            }`}
          >
            Familia
          </button>
        </div>
        <Link to="/app/demo/theme" className="text-xs font-semibold text-accent">
          Personalizar
        </Link>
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
            {t === 'Compromisos' && (
              <span className="ml-1 inline-flex h-4 min-w-[1rem] px-1 items-center justify-center rounded-full bg-rose-100 text-[9px] text-rose-700">
                2
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'Resumen' && (
        <>
          <SectionLabel>Este mes</SectionLabel>
          <Card className="space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-ink-500">Saldo visible</p>
                <Money amount="S/ 3,240.50" />
              </div>
              <Badge>Marzo 2026</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-emerald-50/80 p-3 border border-emerald-100/60">
                <p className="text-[10px] font-semibold text-emerald-700 uppercase">Ingresos</p>
                <Money amount="S/ 4,100.00" />
              </div>
              <div className="rounded-xl bg-rose-50/80 p-3 border border-rose-100/60">
                <p className="text-[10px] font-semibold text-rose-700 uppercase">Gastos</p>
                <Money amount="S/ 859.50" />
              </div>
            </div>
          </Card>

          <SectionLabel>Prioridad</SectionLabel>
          <Card className="space-y-2">
            <p className="text-sm font-medium text-ink-800">Qué revisar hoy</p>
            <p className="text-xs text-ink-500">2 suscripciones vencen esta semana · revisar categoría “Ocio”</p>
          </Card>

          <SectionLabel>Actividad</SectionLabel>
          <Card>
            <p className="text-xs text-ink-500 mb-3">Últimos movimientos</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-700">Supermercado</span>
                <Money amount="-S/ 84.20" muted />
              </div>
              <div className="flex justify-between">
                <span className="text-ink-700">Nómina</span>
                <Money amount="S/ 4,100.00" />
              </div>
            </div>
          </Card>
        </>
      )}

      {tab === 'Análisis' && (
        <Card>
          <p className="text-sm text-ink-600 mb-4">Tendencia simple: gastos por semana (sin saturar el gráfico).</p>
          <div className="h-36 rounded-xl bg-gradient-to-b from-indigo-50 to-white border border-indigo-100/60 flex items-end gap-1 px-2 pb-2">
            {[40, 65, 35, 80, 50, 70, 45].map((h, i) => (
              <div key={i} className="flex-1 rounded-t-md bg-indigo-200/90" style={{ height: `${h}%` }} />
            ))}
          </div>
        </Card>
      )}

      {tab === 'Compromisos' && (
        <div className="space-y-3">
          <Card>
            <p className="text-sm font-semibold text-ink-800 mb-2">Próximos pagos</p>
            <p className="text-xs text-ink-500">Netflix · S/ 44.90 · en 3 días</p>
          </Card>
          <Card>
            <p className="text-sm font-semibold text-ink-800 mb-2">Deudas</p>
            <p className="text-xs text-ink-500">Cuota tarjeta · S/ 320 · 12 abr</p>
          </Card>
        </div>
      )}
    </div>
  )
}

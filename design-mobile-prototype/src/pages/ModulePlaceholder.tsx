import { Link } from 'react-router-dom'
import { Card, Badge, SectionLabel } from '../ui/Primitives'

type Props = {
  kicker?: string
  description: string
  premium?: boolean
  emptyHint?: string
}

export function ModulePlaceholder({ kicker, description, premium, emptyHint }: Props) {
  return (
    <div className="px-4 py-4 space-y-4">
      {premium && (
        <div className="flex justify-end">
          <Badge variant="premium">Premium</Badge>
        </div>
      )}
      {kicker && <SectionLabel>{kicker}</SectionLabel>}
      <Card>
        <p className="text-sm text-ink-600 leading-relaxed">{description}</p>
      </Card>
      {emptyHint && (
        <Card className="border-dashed border-2 border-ink-200/80 bg-ink-50/50">
          <p className="text-sm text-ink-500 text-center py-6">{emptyHint}</p>
          <Link
            to="/app/demo/transaction"
            className="block w-full text-center py-3 rounded-xl bg-accent text-white text-sm font-semibold active:scale-[0.99] transition-transform"
          >
            Añadir primer movimiento
          </Link>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Card className="p-3">
          <p className="text-[10px] text-ink-400 font-medium uppercase">Este mes</p>
          <p className="text-lg font-bold text-ink-900 tabular-nums mt-1">S/ 0.00</p>
        </Card>
        <Card className="p-3">
          <p className="text-[10px] text-ink-400 font-medium uppercase">Estado</p>
          <p className="text-sm font-semibold text-ink-700 mt-1">Sin datos</p>
        </Card>
      </div>
    </div>
  )
}

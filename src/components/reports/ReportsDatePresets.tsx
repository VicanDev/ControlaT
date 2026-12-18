// =====================================================
// ReportsDatePresets - Selector intuitivo de periodos
// Presets: Este mes, Mes pasado, Últimos 3 meses, Este año (+ Personalizado opcional)
// =====================================================

import { DATE_PRESETS, REPORTS_CUSTOM_PRESET_ID } from '../../hooks/useReportsData'

interface ReportsDatePresetsProps {
    value: string
    onChange: (presetId: string) => void
    /** Chip "Personalizado" para rango de fechas libre */
    showCustom?: boolean
}

export function ReportsDatePresets({ value, onChange, showCustom }: ReportsDatePresetsProps) {
    return (
        <div className="flex gap-2 w-full overflow-x-auto pb-2 sm:pb-0 scrollbar-hide">
            {DATE_PRESETS.map((preset) => (
                <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange(preset.id)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex-shrink-0 ${
                        value === preset.id
                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                            : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800'
                    }`}
                >
                    {preset.label}
                </button>
            ))}
            {showCustom && (
                <button
                    type="button"
                    onClick={() => onChange(REPORTS_CUSTOM_PRESET_ID)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex-shrink-0 ${
                        value === REPORTS_CUSTOM_PRESET_ID
                            ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                            : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800'
                    }`}
                >
                    Personalizado
                </button>
            )}
        </div>
    )
}

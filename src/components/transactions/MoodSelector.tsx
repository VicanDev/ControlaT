import { cn } from '../../lib/utils'


export type Mood = 'happy' | 'neutral' | 'sad' | 'stressed' | 'excited'

interface MoodSelectorProps {
    value?: Mood
    onChange: (mood: Mood) => void
}

export function MoodSelector({ value, onChange }: MoodSelectorProps) {
    const moods: { type: Mood; emoji: string; label: string }[] = [
        { type: 'happy', emoji: '😊', label: 'Bien' },
        { type: 'excited', emoji: '🤩', label: 'Top' },
        { type: 'neutral', emoji: '😐', label: 'Normal' },
        { type: 'stressed', emoji: '😫', label: 'Estresado' },
        { type: 'sad', emoji: '😢', label: 'Mal' },
    ]

    return (
        <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                ¿Cómo te sentiste gastando esto? <span className="text-xs text-gray-400 font-normal">(Psicología Financiera)</span>
            </label>
            <div className="flex gap-2">
                {moods.map((m) => (
                    <button
                        key={m.type}
                        type="button"
                        onClick={() => onChange(m.type)}
                        className={cn(
                            "flex-1 p-2 rounded-xl text-xl transition-all border-2",
                            value === m.type
                                ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-110 shadow-sm"
                                : "border-transparent bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 grayscale hover:grayscale-0"
                        )}
                        title={m.label}
                    >
                        {m.emoji}
                    </button>
                ))}
            </div>
        </div>
    )
}

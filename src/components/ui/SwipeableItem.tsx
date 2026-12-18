import { useState } from 'react'
import { motion, type PanInfo, useAnimation } from 'framer-motion'
import { Edit, Trash2 } from 'lucide-react'

/** Cuánto puede moverse la fila al deslizar (revela el fondo azul/rojo). */
const SWIPE_MAX = 120

interface SwipeableItemProps {
    children: React.ReactNode
    onEdit: () => void
    onDelete: () => void
    threshold?: number
    /** Si true: sin gesto deslizar (móvil); edición/eliminación bloqueada por ventana de días. */
    mutationsDisabled?: boolean
}

export function SwipeableItem({ children, onEdit, onDelete, threshold = 56, mutationsDisabled = false }: SwipeableItemProps) {
    const controls = useAnimation()
    const [_isDragging, setIsDragging] = useState(false)

    const handleDragEnd = async (_: any, info: PanInfo) => {
        setIsDragging(false)
        if (mutationsDisabled) {
            await controls.start({ x: 0, transition: { type: 'spring', stiffness: 420, damping: 32 } })
            return
        }
        const offset = info.offset.x

        if (offset < -threshold) {
            onDelete()
        } else if (offset > threshold) {
            onEdit()
        }

        await controls.start({ x: 0, transition: { type: 'spring', stiffness: 420, damping: 32 } })
    }

    if (mutationsDisabled) {
        return <div className="relative mb-2 rounded-3xl">{children}</div>
    }

    return (
        <div className="relative mb-2 overflow-hidden rounded-3xl">
            {/* Un solo degradado (sin junta en el centro) + etiquetas en columnas fijas - Oculto en desktop */}
            <div
                className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl lg:hidden"
                aria-hidden
            >
                <div
                    className="absolute inset-0 bg-[linear-gradient(90deg,#2563eb_0%,#2563eb_50%,#e11d48_50%,#e11d48_100%)] dark:bg-[linear-gradient(90deg,#1d4ed8_0%,#1d4ed8_50%,#be123c_50%,#be123c_100%)]"
                />
                <div className="absolute inset-0 flex items-stretch justify-between px-1">
                    <div className="flex w-1/2 flex-col items-center justify-center gap-1 text-white">
                        <Edit size={22} strokeWidth={2.25} className="shrink-0 opacity-95" />
                        <span className="max-w-[7rem] text-center text-[10px] font-black uppercase leading-tight tracking-wide">
                            Editar
                        </span>
                    </div>
                    <div className="flex w-1/2 flex-col items-center justify-center gap-1 text-white">
                        <Trash2 size={22} strokeWidth={2.25} className="shrink-0 opacity-95" />
                        <span className="max-w-[7rem] text-center text-[10px] font-black uppercase leading-tight tracking-wide">
                            Eliminar
                        </span>
                    </div>
                </div>
            </div>

            <motion.div
                drag="x"
                dragConstraints={{ left: -SWIPE_MAX, right: SWIPE_MAX }}
                dragElastic={0}
                dragMomentum={false}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={handleDragEnd}
                animate={controls}
                className="relative z-10 cursor-grab touch-pan-y rounded-2xl will-change-transform active:cursor-grabbing"
                whileTap={{ cursor: 'grabbing' }}
            >
                {children}
            </motion.div>
        </div>
    )
}

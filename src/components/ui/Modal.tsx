import { Fragment, useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

interface ModalProps {
    isOpen: boolean
    onClose: () => void
    title?: string
    children: React.ReactNode
    /** Controla si el modal se cierra al hacer click en el fondo. Por defecto: true. */
    closeOnBackdropClick?: boolean
    /** En móvil/iOS: ajusta la altura del modal cuando abre el teclado (visualViewport) para que no se descuadre. */
    keyboardAware?: boolean
    /** Ajuste del margen interno del contenido. 'none' para que llegue a los bordes. */
    padding?: 'none' | 'default'
    /** Ancho máximo del modal. Por defecto es lg. */
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full'
}

export function Modal({ 
    isOpen, 
    onClose, 
    title, 
    children, 
    closeOnBackdropClick = true, 
    keyboardAware = false,
    padding = 'default',
    maxWidth = 'lg'
}: ModalProps) {
    const [maxHeight, setMaxHeight] = useState<string | undefined>(undefined)

    const maxWidthClass = {
        sm: 'max-w-sm',
        md: 'max-w-md',
        lg: 'max-w-lg',
        xl: 'max-w-xl',
        '2xl': 'max-w-2xl',
        '3xl': 'max-w-3xl',
        '4xl': 'max-w-4xl',
        '5xl': 'max-w-5xl',
        full: 'max-w-full m-4'
    }[maxWidth]

    useEffect(() => {
        if (!isOpen || !keyboardAware || typeof window === 'undefined' || !window.visualViewport) return
        const vv = window.visualViewport
        const update = () => {
            // Dejamos un margen pequeño para que no pegue a los bordes (vViewport real)
            setMaxHeight(`${Math.round(vv.height) - 16}px`)
        }
        update()
        vv.addEventListener('resize', update)
        vv.addEventListener('scroll', update)
        return () => {
            vv.removeEventListener('resize', update)
            vv.removeEventListener('scroll', update)
        }
    }, [isOpen, keyboardAware])

    if (!isOpen) return null

    return createPortal(
        <Fragment>
            <div
                className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm z-50 transition-opacity"
                onClick={closeOnBackdropClick ? onClose : undefined}
            />
            <div 
                className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none overflow-hidden" 
                style={{ 
                    paddingBottom: 'env(safe-area-inset-bottom, 16px)',
                    // En iOS, el visualViewport puede cambiar el top/left.
                    // Aquí usamos flex center pero el contenedor puede necesitar offset.
                }}
            >
                {/* Modal Panel: Centered and dynamic height */}
                <div
                    className={cn(
                        "pointer-events-auto relative w-full bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col animate-in fade-in zoom-in-95 duration-200",
                        maxWidthClass,
                        !keyboardAware && "max-h-[85dvh]"
                    )}
                    style={keyboardAware && maxHeight ? { maxHeight } : undefined}
                >
                    {/* Header (Fixed) - Only if title is provided */}
                    {title && (
                        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-100 dark:border-slate-800 shrink-0">
                            <h3 translate="no" className="text-xl font-bold text-gray-900 dark:text-white notranslate pr-2">{title}</h3>
                            <button
                                type="button"
                                onClick={onClose}
                                className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-colors touch-manipulation"
                                style={{ touchAction: 'manipulation' }}
                                aria-label="Cerrar"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    )}

                    {/* Content (Scrollable) */}
                    <div 
                        className={cn(
                            "flex-1 min-h-0 overflow-y-auto overscroll-contain",
                            padding === 'default' && "p-4 sm:p-6"
                        )}
                        style={{ paddingBottom: padding === 'default' ? 'max(1.5rem, env(safe-area-inset-bottom, 0))' : undefined }}
                    >
                        {children}
                    </div>
                </div>
            </div>
        </Fragment>,
        document.body
    )
}

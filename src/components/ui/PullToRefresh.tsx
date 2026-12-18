import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
    onRefresh: () => Promise<void>;
    children: React.ReactNode;
}

const PULL_THRESHOLD = 80;
const MAX_PULL = 130;

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
    const [isMobile, setIsMobile] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    
    // Controles de Framer Motion para 60fps usando GPU sin renderizados inútiles
    const y = useMotionValue(0);
    const opacity = useTransform(y, [0, PULL_THRESHOLD], [0, 1]);
    const scale = useTransform(y, [0, PULL_THRESHOLD], [0.5, 1]);
    const rotate = useTransform(y, [0, PULL_THRESHOLD * 1.5], [0, 360]);

    const startY = useRef(0);
    const isPulling = useRef(false);

    useEffect(() => {
        // Solo activar para móviles / táctiles. 
        // Si tiene puntero de precisión (mouse), lo mantenemos limpio y desactivado.
        const checkMobile = () => {
            const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
            // Se asume que no es táctil puro si primary-pointing-device es mouse, pero hasTouch es un buen proxy general.
            setIsMobile(hasTouch);
        };
        checkMobile();
    }, []);

    // Bypass puro en computadoras de escritorio (Web). 0% de penalización de rendimiento.
    if (!isMobile) {
        return <>{children}</>;
    }

    const handleTouchStart = (e: React.TouchEvent) => {
        // En ControlaT, el scroll suele nacer del body o app-scroll
        const scrollContainer = document.getElementById('app-main-scroll') || document.documentElement || document.body;
        // Solo permite jalar si estamos hasta arriba absolutamente (para no interrumpir scrolling normal)
        if (scrollContainer.scrollTop <= 1 && !isRefreshing) {
            startY.current = e.touches[0].clientY;
            isPulling.current = true;
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (!isPulling.current || isRefreshing) return;
        
        const touchY = e.touches[0].clientY;
        const deltaY = touchY - startY.current;

        // Si jala hacia abajo, activamos la física líquida
        if (deltaY > 0) {
            const dampenedPull = Math.min(deltaY * 0.45, MAX_PULL);
            y.set(dampenedPull);
        }
    };

    const handleTouchEnd = async () => {
        if (!isPulling.current) return;
        isPulling.current = false;

        const currentY = y.get();

        if (currentY >= PULL_THRESHOLD && !isRefreshing) {
            setIsRefreshing(true);
            // Mantiene el globo de recarga en pantalla
            animate(y, 60, { type: 'spring', stiffness: 400, damping: 30 });
            
            try {
                // Ejecuta consultas, espera su respuesta.
                await onRefresh();
            } finally {
                // Cierra la animación de éxito resbalando a 0
                setIsRefreshing(false);
                animate(y, 0, { type: 'spring', stiffness: 300, damping: 30 });
            }
        } else if (currentY > 0) {
            // Cancela la tirada si fue muy corta (sin activar nada)
            animate(y, 0, { type: 'spring', stiffness: 300, damping: 30 });
        }
    };

    return (
        <div 
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="w-full relative touch-pan-y"
        >
            <motion.div 
                className="absolute top-0 left-0 right-0 flex items-center justify-center pointer-events-none z-50 h-0"
                style={{ y }}
            >
                <motion.div 
                    className="bg-white dark:bg-slate-800 rounded-full w-10 h-10 shadow-[0_8px_30px_rgb(0,0,0,0.12)] border-2 border-gray-100/50 dark:border-slate-700/50 text-blue-500 flex items-center justify-center backdrop-blur-sm -mt-12"
                    style={{ opacity, scale }}
                >
                    {/* Al estar recargando gira infinito, si no, se une matemáticamente al dedo */}
                    <motion.div 
                        style={isRefreshing ? {} : { rotate }}
                        animate={isRefreshing ? { rotate: 360 } : {}}
                        transition={isRefreshing ? { repeat: Infinity, ease: 'linear', duration: 1 } : {}}
                    >
                        <RefreshCw size={22} strokeWidth={2.5} className={isRefreshing ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400'} />
                    </motion.div>
                </motion.div>
            </motion.div>
            
            <motion.div style={{ y }}>
                {children}
            </motion.div>
        </div>
    );
}

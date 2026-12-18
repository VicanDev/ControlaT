import React, { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Download, Share2, Sparkles, Trophy, CheckCircle2 } from 'lucide-react'
import html2canvas from 'html2canvas'
import { toast } from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'

interface AchievementShareModalProps {
    isOpen: boolean
    onClose: () => void
    achievement: {
        title: string
        desc: string
        icon: string | React.ReactNode
        rarity: 'common' | 'rare' | 'epic' | 'legendary'
        xp?: number
    } | null
}

const RARITY_LABELS = {
    common: 'LOGRO COMÚN',
    rare: 'LOGRO RARO ✦',
    epic: 'LOGRO ÉPICO ✦✦',
    legendary: 'LOGRO LEGENDARIO ✦✦✦',
}

const RARITY_BG = {
    common: 'from-slate-900 via-slate-800 to-slate-900 border-slate-700',
    rare: 'from-slate-900 via-blue-950 to-slate-900 border-blue-600/50',
    epic: 'from-slate-900 via-purple-950 to-slate-900 border-purple-600/50',
    legendary: 'from-amber-950 via-slate-900 to-amber-950 border-amber-500/60',
}

export function AchievementShareModal({ isOpen, onClose, achievement }: AchievementShareModalProps) {
    const { user } = useAuth()
    const cardRef = useRef<HTMLDivElement>(null)
    const [isGenerating, setIsGenerating] = useState(false)

    if (!isOpen || !achievement) return null

    const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Usuario ControlaT'

    const generateImageBlob = async (): Promise<Blob | null> => {
        if (!cardRef.current) return null
        const canvas = await html2canvas(cardRef.current, {
            scale: 2, // High resolution PNG
            useCORS: true,
            backgroundColor: '#090d16',
        })
        return new Promise((resolve) => {
            canvas.toBlob((blob) => resolve(blob), 'image/png')
        })
    }

    const handleDownload = async () => {
        try {
            setIsGenerating(true)
            const blob = await generateImageBlob()
            if (!blob) throw new Error('No se pudo generar la imagen')

            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = `ControlaT-Logro-${achievement.title.replace(/\s+/g, '_')}.png`
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)
            URL.revokeObjectURL(url)

            toast.success('¡Imagen guardada exitosamente!')
        } catch (err) {
            console.error(err)
            toast.error('Error al generar la imagen')
        } finally {
            setIsGenerating(false)
        }
    }

    const handleShare = async () => {
        try {
            setIsGenerating(true)
            const blob = await generateImageBlob()
            if (!blob) throw new Error('Error al preparar la imagen')

            const file = new File([blob], `logro_${achievement.title}.png`, { type: 'image/png' })

            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: `¡Desbloqueé el logro "${achievement.title}" en ControlaT!`,
                    text: `¡Mira mi avance financiero en ControlaT! ${achievement.title} — ${achievement.desc}`,
                    files: [file],
                })
                toast.success('¡Compartido con éxito!')
            } else {
                // Fallback to direct download if Web Share API files is not supported
                await handleDownload()
            }
        } catch (err: any) {
            if (err.name !== 'AbortError') {
                console.error(err)
                toast.error('No se pudo compartir. Descargando imagen...')
                await handleDownload()
            }
        } finally {
            setIsGenerating(false)
        }
    }

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="w-full max-w-sm sm:max-w-md bg-slate-900 rounded-[2.5rem] p-6 shadow-2xl border border-slate-800 relative flex flex-col items-center"
                >
                    {/* Close Button */}
                    <button
                        onClick={onClose}
                        className="absolute top-5 right-5 text-slate-400 hover:text-white bg-slate-800/80 p-2 rounded-full transition-colors"
                    >
                        <X size={18} />
                    </button>

                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <Sparkles size={16} className="text-amber-400 animate-pulse" />
                        Estudio Fotográfico de Logros
                    </h3>

                    {/* TARGET CAPTURE CARD */}
                    <div
                        ref={cardRef}
                        className={`w-full aspect-[4/5] rounded-[2rem] bg-gradient-to-b ${RARITY_BG[achievement.rarity]} border-2 p-6 flex flex-col items-center justify-between text-center relative overflow-hidden shadow-2xl my-2`}
                    >
                        {/* Background Decorative Glow */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-blue-500/10 dark:bg-amber-500/10 blur-3xl rounded-full pointer-events-none" />

                        {/* Top Badge & User Info */}
                        <div className="w-full flex justify-between items-center z-10">
                            <span className="text-[10px] font-black tracking-widest uppercase px-3 py-1 rounded-full bg-black/40 text-amber-300 border border-amber-500/30 backdrop-blur-md">
                                {RARITY_LABELS[achievement.rarity]}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400 truncate max-w-[120px]">
                                {userName}
                            </span>
                        </div>

                        {/* Center Icon & Info */}
                        <div className="flex flex-col items-center justify-center my-auto z-10 space-y-4">
                            <div className="relative">
                                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-slate-950/80 border-2 border-slate-700/80 flex items-center justify-center text-5xl sm:text-6xl shadow-2xl backdrop-blur-md">
                                    {typeof achievement.icon === 'string' ? achievement.icon : <Trophy size={48} className="text-amber-400" />}
                                </div>
                                <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-slate-950 p-1.5 rounded-full shadow-lg">
                                    <CheckCircle2 size={18} strokeWidth={3} />
                                </div>
                            </div>

                            <div className="space-y-1.5 max-w-[260px]">
                                <h4 className="text-xl sm:text-2xl font-black text-white leading-tight drop-shadow-md">
                                    {achievement.title}
                                </h4>
                                <p className="text-xs font-medium text-slate-300/90 leading-snug">
                                    {achievement.desc}
                                </p>
                            </div>

                            {achievement.xp && (
                                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-black">
                                    +{achievement.xp} XP Ganados
                                </div>
                            )}
                        </div>

                        {/* Footer Watermark */}
                        <div className="w-full pt-4 border-t border-white/10 flex items-center justify-between z-10">
                            <div className="flex items-center gap-2">
                                <img
                                    src="/logo-transparent.png"
                                    alt="ControlaT"
                                    className="w-7 h-7 object-contain drop-shadow-sm"
                                    crossOrigin="anonymous"
                                />
                                <span className="text-xs font-black tracking-tight text-white font-outfit">
                                    Controla<span className="text-emerald-400">T</span>
                                </span>
                            </div>
                            <span className="text-[11px] font-bold text-slate-300 tracking-wide">
                                🌐 controla-t.vercel.app
                            </span>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="w-full flex gap-3 mt-4">
                        <button
                            onClick={handleDownload}
                            disabled={isGenerating}
                            className="flex-1 h-14 rounded-full bg-slate-800 hover:bg-slate-700 text-white font-black text-xs tracking-wider flex items-center justify-center gap-2 border border-slate-700 transition-all active:scale-95 disabled:opacity-50"
                        >
                            <Download size={16} />
                            DESCARGAR
                        </button>
                        <button
                            onClick={handleShare}
                            disabled={isGenerating}
                            className="flex-[1.2] h-14 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 transition-all active:scale-95 disabled:opacity-50"
                        >
                            <Share2 size={16} />
                            COMPARTIR
                        </button>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    )
}

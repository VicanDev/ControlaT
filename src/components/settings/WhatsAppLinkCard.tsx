import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageCircle, Link2, Link2Off, ChevronRight, CheckCircle2, Smartphone, Sparkles, X, Shield, Zap, Info } from 'lucide-react'
import { whatsappService } from '../../services/whatsapp'
import toast from 'react-hot-toast'

const LATIN_COUNTRIES = [
    { flag: "🇵🇪", name: "Perú", dialCode: "51" },
    { flag: "🇲🇽", name: "México", dialCode: "52" },
    { flag: "🇨🇴", name: "Colombia", dialCode: "57" },
    { flag: "🇨🇱", name: "Chile", dialCode: "56" },
    { flag: "🇦🇷", name: "Argentina", dialCode: "54" },
    { flag: "🇪C", name: "Ecuador", dialCode: "593" },
    { flag: "🇧🇴", name: "Bolivia", dialCode: "591" },
    { flag: "🇻🇪", name: "Venezuela", dialCode: "58" },
    { flag: "🇺🇸", name: "EE.UU. / Canadá", dialCode: "1" },
    { flag: "🇪🇸", name: "España", dialCode: "34" },
    { flag: "🇺🇾", name: "Uruguay", dialCode: "598" },
    { flag: "🇵🇾", name: "Paraguay", dialCode: "595" },
    { flag: "🇨🇷", name: "Costa Rica", dialCode: "506" },
    { flag: "🇵🇦", name: "Panamá", dialCode: "507" },
    { flag: "🇩🇴", name: "Rep. Dominicana", dialCode: "1" },
    { flag: "🇬🇹", name: "Guatemala", dialCode: "502" },
    { flag: "🇭🇳", name: "Honduras", dialCode: "504" },
    { flag: "🇸🇻", name: "El Salvador", dialCode: "503" },
    { flag: "🇳🇮", name: "Nicaragua", dialCode: "505" },
    { flag: "🇨🇺", name: "Cuba", dialCode: "53" },
    { flag: "🇵🇷", name: "Puerto Rico", dialCode: "1" },
    { flag: "🇬🇶", name: "Guinea Ecuatorial", dialCode: "240" },
    { flag: "🇧🇷", name: "Brasil", dialCode: "55" },
    { flag: "🇮🇹", name: "Italia", dialCode: "39" },
    { flag: "🇵🇹", name: "Portugal", dialCode: "351" },
    { flag: "🌐", name: "Otro (Código Manual)", dialCode: "custom" },
]

interface WhatsAppLinkCardProps {
    isPremium: boolean
    userName?: string
}

/**
 * Tarjeta de vinculación del Asistente de WhatsApp.
 * Visible en: web + Android (sin links de pago, cumple Google Play Policy).
 */
export function WhatsAppLinkCard({ isPremium, userName }: WhatsAppLinkCardProps) {
    const [linkedPhone, setLinkedPhone] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [selectedCountry, setSelectedCountry] = useState(LATIN_COUNTRIES[0])
    const [customDialCode, setCustomDialCode] = useState("")
    const [phoneInput, setPhoneInput] = useState("")
    const [showInfo, setShowInfo] = useState(false)

    useEffect(() => {
        loadLinkedPhone()
    }, [])

    const loadLinkedPhone = async () => {
        setLoading(true)
        const { phone } = await whatsappService.getLinkedPhone()
        setLinkedPhone(phone)
        setLoading(false)
    }

    const handleLink = async () => {
        const code = selectedCountry.dialCode === "custom" ? customDialCode.trim() : selectedCountry.dialCode
        if (!code) {
            toast.error("Ingresa el código del país")
            return
        }
        if (!phoneInput.trim()) {
            toast.error("Ingresa tu número de WhatsApp")
            return
        }
        const fullPhone = (code + phoneInput.trim()).replace(/\D/g, "")
        setSaving(true)
        const result = await whatsappService.linkPhone(fullPhone)
        if (result.success) {
            toast.success("¡WhatsApp vinculado correctamente! 🎉")
            await loadLinkedPhone()
            setPhoneInput("")
            setCustomDialCode("")
        } else {
            toast.error(result.error || "Error al vincular. Intenta de nuevo.")
        }
        setSaving(false)
    }

    const handleUnlink = async () => {
        if (!confirm("¿Seguro que quieres desvincular tu WhatsApp de ControlaT?")) return
        setSaving(true)
        const result = await whatsappService.unlinkPhone()
        if (result.success) {
            toast.success("WhatsApp desvinculado.")
            setLinkedPhone(null)
        } else {
            toast.error(result.error || "Error al desvincular.")
        }
        setSaving(false)
    }

    const openWhatsAppChat = () => {
        const url = whatsappService.generateChatUrl(userName)
        window.open(url, '_blank')
    }

    // ── Casos de estado de carga ──────────────────────────────────────
    if (loading) {
        return (
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 p-5 animate-pulse">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800" />
                    <div className="space-y-2 flex-1">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-full w-40" />
                        <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full w-56" />
                    </div>
                </div>
            </div>
        )
    }

    // ── Modal informativo "¿Cómo funciona?" ───────────────────────────
    const InfoModal = () => (
        <AnimatePresence>
            {showInfo && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
                    <motion.div
                        key="overlay"
                        initial={{ opacity: 0 }} 
                        animate={{ opacity: 1 }} 
                        exit={{ opacity: 0 }}
                        onClick={() => setShowInfo(false)}
                        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
                    />
                    <motion.div
                        key="modal"
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="relative z-10 w-full max-w-lg bg-slate-900 rounded-3xl shadow-2xl border border-slate-700/60 overflow-hidden max-h-[85vh] flex flex-col my-auto"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-5 border-b border-slate-800 shrink-0 bg-slate-900/90 backdrop-blur-md">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md shadow-green-500/20 shrink-0">
                                    <MessageCircle size={18} className="text-white" />
                                </div>
                                <div>
                                    <h4 className="font-black text-sm text-white">¿Cómo funciona?</h4>
                                    <p className="text-[10px] text-slate-400">Asistente de WhatsApp · ControlaT</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setShowInfo(false)} 
                                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        {/* Pasos y Contenido Scrolleable */}
                        <div className="p-5 space-y-4 overflow-y-auto flex-1">
                            {[
                                { num: 1, color: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300", title: "Vincula tu número", desc: "Ingresa tu número de WhatsApp aquí en ControlaT. Solo se realiza una única vez." },
                                { num: 2, color: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300", title: "Escribe 'gasto' o 'ingreso'", desc: "El asistente te guiará paso a paso: te pedirá el monto, detalle y te mostrará tus cuentas numeradas para elegir respondiendo con un número (ej: 1, 2, 3)." },
                                { num: 3, color: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300", title: "O usa atajos y consultas", desc: "Escribe directo 'gasto 45 cena' o consulta en tiempo real '¿cuánto gasté hoy?', 'balance' y 'presupuestos'." },
                            ].map(step => (
                                <div key={step.num} className="flex gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-black text-xs ${step.color}`}>{step.num}</div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-800 dark:text-white">{step.title}</p>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{step.desc}</p>
                                    </div>
                                </div>
                            ))}

                            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-700 to-transparent" />

                            {/* Ejemplos de mensajes */}
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Comandos y ejemplos por WhatsApp</p>
                                <div className="space-y-1.5 flex flex-wrap gap-1">
                                    {[
                                        "gasto",
                                        "ingreso",
                                        "gasto 45 cena",
                                        "ingreso 1500 quincena",
                                        "¿Cuánto gasté hoy?",
                                        "Resumen del mes",
                                        "Balance / Mis saldos",
                                        "Presupuestos",
                                        "cancelar",
                                        "ayuda / ?"
                                    ].map(ex => (
                                        <div key={ex} className="inline-flex items-center gap-1.5 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 text-[11px] font-medium px-3 py-1 rounded-full">
                                            <MessageCircle size={10} />
                                            {ex}
                                        </div>
                                    ))}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 p-2.5 rounded-xl border border-emerald-200/50 dark:border-emerald-800/40 space-y-1.5">
                                    <p>💡 <b>Cómo funciona el nuevo flujo del Asistente:</b></p>
                                    <ul className="list-disc list-inside space-y-1.5">
                                        <li><b>1. Flujo guiado en 3 pasos:</b> Escribe <i>gasto</i> o <i>ingreso</i>. Luego escribe el monto y descripción (ej: <i>45 almuerzo</i>), y finalmente responde con el número de tu cuenta bancaria (ej: <i>1, 2 o 3</i>).</li>
                                        <li><b>2. Atajo rápido:</b> Si tienes prisa, puedes escribir en un solo mensaje <i>"gasto 45 almuerzo"</i> o <i>"ingreso 1200 sueldo"</i> sin esperar preguntas.</li>
                                        <li><b>3. Consultas en tiempo real:</b> Pregúntale <i>"¿cuánto gasté hoy?"</i>, <i>"balance"</i> o <i>"presupuestos"</i> para ver tus números al instante.</li>
                                        <li><b>4. Cancelar o ayuda:</b> Escribe <i>"cancelar"</i> en cualquier momento para abortar un registro o <i>"ayuda"</i> para ver la guía completa.</li>
                                    </ul>
                                </div>
                            </div>

                            {/* Privacidad */}
                            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                                <Shield size={14} className="text-slate-500 shrink-0 mt-0.5" />
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                                    ControlaT solo lee el texto que tú le envíes directamente al Asistente. No accede a tus otros chats de WhatsApp ni a ningún dato sin tu acción explícita.
                                </p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )

    // ── CASO: No es Premium (bloqueo con invitación) ──────────────────
    if (!isPremium) {
        return (
            <>
                <InfoModal />
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 p-5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                                <MessageCircle size={22} className="text-slate-400" />
                            </div>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <h3 className="font-black text-sm text-slate-900 dark:text-white">Asistente de WhatsApp</h3>
                                    <button onClick={() => setShowInfo(true)} className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                        <Info size={11} className="text-slate-400" />
                                    </button>
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    Registra tus gastos e ingresos escribiéndole por mensaje de texto
                                </p>
                            </div>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/10 to-purple-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 shrink-0 whitespace-nowrap">
                            Plan ControlaTodo 💎
                        </span>
                    </div>

                    {/* Preview de funcionalidades bloqueadas */}
                    <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-br from-purple-500/10 to-indigo-500/10 dark:from-purple-950/20 dark:to-indigo-950/20 border border-purple-500/20">
                        <p className="text-xs font-bold text-purple-900 dark:text-purple-200 mb-2">Beneficio exclusivo del Plan ControlaTodo 💎:</p>
                        <div className="space-y-1">
                            {[
                                "Registra tus gastos e ingresos directamente escribiéndole por mensaje de texto",
                                "La IA de Gemini interpreta lenguaje natural en segundos",
                                "Asigna cuentas y categorías automáticamente",
                                "Incluye a tu pareja sin ningún costo adicional"
                            ].map(f => (
                                <div key={f} className="flex items-center gap-2 text-[11px] text-purple-700 dark:text-purple-300">
                                    <div className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0" />
                                    {f}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </>
        )
    }

    // ── CASO: Premium + ya vinculado ──────────────────────────────────
    if (linkedPhone) {
        return (
            <>
                <InfoModal />
                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 overflow-hidden"
                >
                    {/* Header — Activo */}
                    <div className="p-5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-green-500/20 shrink-0">
                                <MessageCircle size={22} className="text-white" />
                            </div>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <h3 className="font-black text-sm text-slate-900 dark:text-white">Asistente de WhatsApp</h3>
                                    <button onClick={() => setShowInfo(true)} className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                        <Info size={11} className="text-slate-400" />
                                    </button>
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                    <CheckCircle2 size={11} className="text-green-500" />
                                    <p className="text-[11px] text-green-600 dark:text-green-400 font-bold">Activo · {whatsappService.formatPhoneDisplay(linkedPhone)}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Cuerpo expandido */}
                    <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800/50 pt-4">

                        {/* Botón de abrir chat */}
                        <button
                            onClick={openWhatsAppChat}
                            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-lg shadow-green-500/20 hover:shadow-green-500/30 transition-all hover:scale-[1.01] active:scale-[0.99]"
                        >
                            <div className="flex items-center gap-3">
                                <MessageCircle size={18} className="text-white/90" />
                                <div className="text-left">
                                    <p className="text-sm font-black">Abrir Asistente en WhatsApp</p>
                                    <p className="text-[10px] text-white/70">Registra gastos sin abrir la app</p>
                                </div>
                            </div>
                            <ChevronRight size={18} className="text-white/80" />
                        </button>

                        {/* Ejemplos rápidos */}
                        <div>
                            <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2">Puedes escribirle:</p>
                            <div className="flex flex-wrap gap-1.5">
                                {["35 almuerzo", "Gasté 80 en taxi", "¿Cuánto gasté hoy?", "Me pagaron 500", "Resumen"].map(ex => (
                                    <span key={ex} onClick={openWhatsAppChat} className="cursor-pointer text-[11px] font-medium px-2.5 py-1 rounded-full bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400 border border-green-200/50 dark:border-green-800/30 hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors">
                                        {ex}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Desvincular */}
                        <button
                            onClick={handleUnlink}
                            disabled={saving}
                            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700/50 text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800/30 transition-all"
                        >
                            <Link2Off size={13} />
                            Desvincular WhatsApp
                        </button>
                    </div>
                </motion.div>
            </>
        )
    }

    // ── CASO: Premium + NO vinculado ──────────────────────────────────
    return (
        <>
            <InfoModal />
            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/50 overflow-hidden"
            >
                {/* Header */}
                <div className="p-5">
                    <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-green-500/20 shrink-0">
                            <MessageCircle size={22} className="text-white" />
                        </div>
                        <div className="flex-1">
                            <div className="flex items-center gap-1.5">
                                <h3 className="font-black text-sm text-slate-900 dark:text-white">Asistente de WhatsApp</h3>
                                <button onClick={() => setShowInfo(true)} className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                                    <Info size={11} className="text-slate-400" />
                                </button>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                Vincula tu número para empezar
                            </p>
                        </div>
                        <div className="px-2.5 py-1 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-[10px] font-black uppercase tracking-wider border border-green-200 dark:border-green-800/30">
                            Disponible
                        </div>
                    </div>
                </div>

                {/* Formulario de vinculación */}
                <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800/50 pt-4">

                    {/* Instrucción */}
                    <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-800/30">
                        <Smartphone size={14} className="text-blue-500 shrink-0 mt-0.5" />
                        <p className="text-[11px] text-blue-700 dark:text-blue-300 leading-relaxed">
                            Ingresa el número de WhatsApp que usarás para registrar tus gastos. Debe ser el mismo número de este dispositivo.
                        </p>
                    </div>

                    {/* Campo de número con selector de país */}
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Tu país y número de WhatsApp</label>
                        <div className="flex gap-2">
                            {/* Selector desplegable de país */}
                            <select
                                value={selectedCountry.dialCode === "custom" ? "custom" : selectedCountry.dialCode}
                                onChange={e => {
                                    const country = LATIN_COUNTRIES.find(c => c.dialCode === e.target.value) || LATIN_COUNTRIES[0]
                                    setSelectedCountry(country)
                                }}
                                className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-2 border-transparent focus:border-green-500 text-sm font-bold text-slate-800 dark:text-white outline-none cursor-pointer"
                            >
                                {LATIN_COUNTRIES.map(c => (
                                    <option key={c.name} value={c.dialCode} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white">
                                        {c.flag} {c.name} {c.dialCode !== "custom" ? `(+${c.dialCode})` : ""}
                                    </option>
                                ))}
                            </select>

                            <input
                                type="tel"
                                placeholder="987 654 321"
                                value={phoneInput}
                                onChange={e => setPhoneInput(e.target.value.replace(/\D/g, ""))}
                                onKeyDown={e => e.key === "Enter" && handleLink()}
                                className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-2xl border-2 border-transparent focus:border-green-500 focus:bg-white dark:focus:bg-slate-900 transition-all text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                            />
                        </div>

                        {/* Campo de código manual si elige "Otro" */}
                        {selectedCountry.dialCode === "custom" && (
                            <div className="mt-2 flex items-center gap-2 px-3.5 py-2 bg-slate-50 dark:bg-slate-800 rounded-2xl border-2 border-transparent focus-within:border-green-500">
                                <span className="text-xs font-bold text-green-600 dark:text-green-400">+</span>
                                <input
                                    type="tel"
                                    placeholder="Escribe el código del país (ej: 44, 49)"
                                    value={customDialCode}
                                    onChange={e => setCustomDialCode(e.target.value.replace(/\D/g, ""))}
                                    className="w-full bg-transparent text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 outline-none"
                                />
                            </div>
                        )}
                        <p className="text-[10px] text-slate-400 mt-1.5 ml-1">Selecciona la bandera de tu país e ingresa tu número local.</p>
                    </div>

                    {/* Botón vincular */}
                    <button
                        onClick={handleLink}
                        disabled={saving || !phoneInput.trim()}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-black text-sm shadow-lg shadow-green-500/20 hover:shadow-green-500/30 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                    >
                        {saving ? (
                            <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Vinculando...</>
                        ) : (
                            <><Link2 size={16} /> Vincular mi WhatsApp</>
                        )}
                    </button>

                    {/* Capacidades del asistente */}
                    <div className="grid grid-cols-2 gap-2 mt-2">
                        {[
                            { icon: Zap, label: "Registro instantáneo", color: "text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/20" },
                            { icon: Sparkles, label: "IA que te entiende", color: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/20" },
                            { icon: MessageCircle, label: "Lenguaje natural", color: "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-950/20" },
                            { icon: Shield, label: "100% seguro", color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/20" },
                        ].map(({ icon: Icon, label, color }) => (
                            <div key={label} className={`flex items-center gap-2 p-2.5 rounded-xl text-[11px] font-bold ${color}`}>
                                <Icon size={13} className="shrink-0" />
                                {label}
                            </div>
                        ))}
                    </div>
                </div>
            </motion.div>
        </>
    )
}

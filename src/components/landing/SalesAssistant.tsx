import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, ChevronRight, Zap } from 'lucide-react';
import { salesFlowData, type SalesNode } from '../../data/SalesFlow';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../../context/PlatformContext'

interface ChatMessage {
    id: string;
    text: string;
    isBot: boolean;
}

function interpolateSlots(text: string): string {
    return text;
}

export function SalesAssistant() {
    const [isOpen, setIsOpen] = useState(false);
    const [hasOpened, setHasOpened] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [currentNode, setCurrentNode] = useState<SalesNode>(salesFlowData["inicio"]);
    const [isTyping, setIsTyping] = useState(false);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const navigate = useNavigate();
    const { hidePremiumLockUi } = usePlatform()

    // Compliance Play Store / TWA / PWA: no mostrar UI de venta/planes.
    if (hidePremiumLockUi) return null

    // Scroll to bottom when messages change
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }

    useEffect(() => {
        if (isOpen) {
            scrollToBottom();
        }
    }, [messages, isOpen, isTyping]);

    // Initial greeting when opened for the first time
    useEffect(() => {
        if (isOpen && !hasOpened && messages.length === 0) {
            setHasOpened(true);
            simulateBotResponse(salesFlowData["inicio"]);
        }
    }, [isOpen]);

    const simulateBotResponse = async (node: SalesNode) => {
        setIsTyping(true);
        setCurrentNode(node);

        // Simular tiempo de escritura para sentirse más humano
        await new Promise(resolve => setTimeout(resolve, 800));

        setIsTyping(false);

        const botMessages = Array.isArray(node.botMessage) ? node.botMessage : [node.botMessage];
        for (let i = 0; i < botMessages.length; i++) {
            // Si hay múltiples mensajes, añadir un pequeño delay entre ellos
            if (i > 0) {
                setIsTyping(true);
                await new Promise(resolve => setTimeout(resolve, 600));
                setIsTyping(false);
            }
            const msgId = `bot-${Date.now()}-${i}`;
            const text = interpolateSlots(botMessages[i]);
            setMessages(prev => [...prev, { id: msgId, text, isBot: true }]);
        }
    };

    const handleOptionSelect = async (option: SalesNode['options'][0]) => {
        // Añadir el mensaje del usuario al chat
        setMessages(prev => [...prev, { id: `user-${Date.now()}`, text: option.label, isBot: false }]);

        // Si la opción seleccionada es "Ver planes", llevar directamente a la página de planes (/premium)
        const isVerPlanes = option.nextId === 'cierre_planes' ||
            option.action === 'redirect_premium' ||
            option.label.toLowerCase().includes('ver plan') ||
            option.label.toLowerCase().includes('ver todos los planes')

        if (isVerPlanes) {
            setIsTyping(true);
            await new Promise(resolve => setTimeout(resolve, 400));
            setIsTyping(false);
            setMessages(prev => [...prev, { id: `bot-${Date.now()}`, text: "¡Claro! Te llevo a ver todos nuestros planes y precios...", isBot: true }]);
            await new Promise(resolve => setTimeout(resolve, 600));
            setIsOpen(false);
            navigate('/premium');
            return;
        }

        // Si hay un nodo siguiente, cargarlo primero para dar feedback visual antes de la acción
        const nextNode = salesFlowData[option.nextId];
        if (nextNode) {
            await simulateBotResponse(nextNode);
        }

        // Ejecutar acción si existe (después de mostrar el mensaje del nodo end)
        if (option.action) {
            await new Promise(resolve => setTimeout(resolve, 1000));

            if (option.action === 'redirect_register') {
                navigate('/register');
            } else if (option.action === 'redirect_annual' || option.action === 'redirect_premium') {
                navigate('/premium');
            } else if (option.action === 'redirect_monthly' || option.action === 'redirect_quarterly') {
                navigate('/premium');
            }
            setIsOpen(false);
        }
    };

    return (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 flex flex-col items-end pointer-events-none">

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="mb-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md sm:w-80 sm:max-w-none flex flex-col overflow-hidden pointer-events-auto"
                        style={{ height: '70vh', maxHeight: '520px' }}
                    >
                        {/* Header */}
                        <div className="flex-shrink-0 bg-emerald-600 p-4 flex justify-between items-center text-white">
                            <div className="flex items-center gap-3">
                                <div className="relative">
                                    <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                                        <Zap className="w-5 h-5 text-emerald-100" fill="currentColor" />
                                    </div>
                                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 border-2 border-emerald-600 rounded-full"></span>
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm">Asesor ControlaT</h3>
                                    <p className="text-xs text-emerald-100/80">En línea</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="p-2 hover:bg-white/10 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-white/50"
                                aria-label="Cerrar chat"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Chat Messages - prioridad: más espacio para la conversación */}
                        <div
                            className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-[#02040a]"
                            role="log"
                            aria-live="polite"
                            aria-label="Conversación con el asesor"
                        >
                            {messages.map((msg) => (
                                <motion.div
                                    key={msg.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`flex ${msg.isBot ? 'justify-start' : 'justify-end'}`}
                                >
                                    <div className={`max-w-[90%] rounded-2xl text-left ${msg.isBot
                                        ? 'p-4 bg-white dark:bg-slate-800 border-2 border-emerald-100 dark:border-emerald-900/50 text-slate-800 dark:text-slate-100 rounded-tl-sm shadow-md text-base font-semibold leading-snug'
                                        : 'p-3 bg-emerald-600 text-white rounded-tr-sm shadow-md text-sm font-medium'
                                        }`}>
                                        {msg.text}
                                    </div>
                                </motion.div>
                            ))}

                            {isTyping && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex justify-start"
                                >
                                    <div className="bg-white dark:bg-slate-800 border-2 border-emerald-100 dark:border-emerald-900/50 p-3 rounded-2xl rounded-tl-sm flex gap-1 items-center shadow-md">
                                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce"></div>
                                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></div>
                                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                                    </div>
                                </motion.div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Options - bloque compacto y con scroll para no robar espacio a la conversación */}
                        <div className="flex-shrink-0 p-3 pt-2 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                            {(!isTyping && currentNode.options.length > 0) && (
                                <div className="space-y-1">
                                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium uppercase tracking-wider mb-1 select-none">Elige una opción:</p>
                                    <div className="max-h-[140px] overflow-y-auto flex flex-col gap-1 pr-0.5 custom-scrollbar">
                                        {currentNode.options.map((opt, idx) => (
                                            <motion.button
                                                key={idx}
                                                whileHover={{ scale: 1.01 }}
                                                whileTap={{ scale: 0.99 }}
                                                onClick={() => handleOptionSelect(opt)}
                                                className="text-left w-full py-1.5 px-3 bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 hover:border-emerald-400/50 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors flex items-center justify-between group"
                                            >
                                                <span className="truncate pr-2">{opt.label}</span>
                                                <ChevronRight size={12} className="text-slate-400 group-hover:text-emerald-500 transition-colors shrink-0" />
                                            </motion.button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {(!isTyping && currentNode.options.length === 0) && (
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setIsOpen(false)}
                                        className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors"
                                    >
                                        Cerrar Chat
                                    </button>
                                </div>
                            )}
                        </div>

                    </motion.div>
                )}
            </AnimatePresence>

            {/* Float Button Launcher */}
            <AnimatePresence>
                {!isOpen && (
                    <motion.button
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setIsOpen(true)}
                        className="relative bg-emerald-600 hover:bg-emerald-500 text-white p-4 rounded-full shadow-xl shadow-emerald-600/30 flex items-center justify-center group focus:outline-none focus:ring-4 focus:ring-emerald-400/50 pointer-events-auto"
                        aria-label="Abrir asesor de ventas"
                    >
                        {/* Pulse Effect */}
                        <div className="absolute inset-0 rounded-full bg-emerald-600 animate-ping opacity-20"></div>

                        {!hasOpened && (
                            <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 border-2 border-white dark:border-[#02040a] rounded-full animate-pulse z-10"></div>
                        )}

                        <MessageCircle size={28} className="relative z-10" />

                        {/* Tooltip visible only when not opened yet */}
                        {!hasOpened && (
                            <div className="absolute right-full mr-4 top-1/2 -translate-y-1/2 whitespace-nowrap bg-slate-900 text-white text-xs font-bold py-2 px-3 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                                ¿Necesitas ayuda?
                                <div className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-slate-900 rotate-45"></div>
                            </div>
                        )}
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
}

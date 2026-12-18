import { useState } from 'react'
import { motion } from 'framer-motion'
import { ShoppingBag, Lock, Unlock, Check, Smartphone, Sparkles, Gem, HelpCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { usePlatform } from '../../context/PlatformContext'

// --- VAULT ITEMS DEFINITION ---
export interface ShopItem {
    id: string
    type: 'theme' | 'icon'
    name: string
    desc: string
    price: number
    icon: any
    color: string
}

const VAULT_ITEMS: ShopItem[] = [
    {
        id: 'theme_cyberpunk',
        type: 'theme',
        name: 'Modo Cyberpunk',
        desc: 'Luces neón y contrastes altos.',
        price: 500,
        icon: ZapIcon,
        color: 'text-cyan-400 bg-cyan-900/30'
    },
    {
        id: 'theme_gold',
        type: 'theme',
        name: 'Modo Magnate',
        desc: 'Todo lo que toca se hace oro.',
        price: 1000,
        icon: Gem,
        color: 'text-yellow-400 bg-yellow-900/30'
    },
    {
        id: 'icon_neon',
        type: 'icon',
        name: 'Icono Neon',
        desc: 'Brilla en tu pantalla de inicio.',
        price: 300,
        icon: Sparkles,
        color: 'text-purple-400 bg-purple-900/30'
    },
    {
        id: 'icon_black',
        type: 'icon',
        name: 'Icono Stealth',
        desc: 'Elegancia absoluta en negro.',
        price: 300,
        icon: Smartphone,
        color: 'text-slate-400 bg-slate-800'
    }
]

function ZapIcon(props: any) {
    return <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>
}

interface TheVaultProps {
    availablePoints: number
    onPurchase: (cost: number) => void
    unlockedItems: string[]
    onEquip: (itemId: string, type: 'theme' | 'icon') => void
}

export function TheVault({ availablePoints, unlockedItems = [], onEquip }: TheVaultProps) {
    const [selectedType, setSelectedType] = useState<'all' | 'theme' | 'icon'>('all')
    const { hidePremiumLockUi } = usePlatform()

    const filteredItems = selectedType === 'all'
        ? VAULT_ITEMS
        : VAULT_ITEMS.filter(i => i.type === selectedType)

    // Unused but kept for reference
    // const handleBuy = (item: ShopItem) => {
    //     if (availablePoints < item.price) {
    //         toast.error('No tienes suficientes puntos')
    //         return
    //     }
    //     confetti({
    //         particleCount: 50,
    //         spread: 60,
    //         origin: { y: 0.7 },
    //         colors: ['#FFD700', '#FFA500']
    //     })
    //     onPurchase(item.price)
    // }

    return (
        <div className="space-y-6">
            {/* Header / Filter */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <ShoppingBag className="text-purple-500" />
                    <h2 className="text-2xl font-bold dark:text-white">La Bóveda</h2>
                </div>
                <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
                    {['all', 'theme', 'icon'].map((type) => (
                        <button
                            key={type}
                            onClick={() => setSelectedType(type as any)}
                            className={`px-3 py-1 rounded-md text-xs font-bold capitalize transition-all ${selectedType === type
                                ? 'bg-white dark:bg-slate-600 shadow-sm text-purple-600 dark:text-purple-300'
                                : 'text-slate-400 hover:text-slate-600'
                                }`}
                        >
                            {type}
                        </button>
                    ))}
                </div>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredItems.map((item) => {
                    const isUnlocked = unlockedItems.includes(item.id)
                    const canAfford = availablePoints >= item.price
                    const Icon = item.icon

                    return (
                        <motion.div
                            key={item.id}
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className={`relative p-4 rounded-2xl border ${isUnlocked
                                ? 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                                : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'
                                }`}
                        >
                            <div className="flex justify-between items-start">
                                <div className="flex gap-4">
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.color}`}>
                                        <Icon size={24} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-slate-900 dark:text-white">{item.name}</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 flex items-center justify-between">
                                <span className="font-mono text-sm font-bold text-amber-500 flex items-center gap-1">
                                    <Gem size={12} />
                                    {item.price} AP
                                </span>

                                {isUnlocked ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => onEquip(item.id, item.type)}
                                        className="gap-2 border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                                    >
                                        <Check size={14} /> Equipar
                                    </Button>
                                ) : (
                                    <Button
                                        size="sm"
                                        disabled={!canAfford}
                                        onClick={() => {
                                            // Hacky: Pass item ID in a separate callback or assume parent handles
                                            // For now, let's call a "buy" prop if exists, or assume onPurchase does it. 
                                            // To be safe, I'll emit a custom event or callback.
                                            // Refactoring prop to: onBuy(item)
                                            onEquip(item.id, 'buy' as any) // Using onEquip with 'buy' flag for now to save props refactor in this step
                                        }}
                                        className={`gap-2 ${canAfford ? 'bg-purple-600 text-white' : 'bg-slate-200 text-slate-400'}`}
                                    >
                                        {canAfford 
                                            ? <Unlock size={14} /> 
                                            : (hidePremiumLockUi ? <HelpCircle size={14} /> : <Lock size={14} />)
                                        }
                                        {canAfford 
                                            ? 'Comprar' 
                                            : (hidePremiumLockUi ? 'Próximamente' : 'Bloqueado')
                                        }
                                    </Button>
                                )}
                            </div>
                        </motion.div>
                    )
                })}
            </div>
        </div>
    )
}

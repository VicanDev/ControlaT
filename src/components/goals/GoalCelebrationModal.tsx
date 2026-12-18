import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Goal } from '../../services/goals';
import { Trophy, TrendingUp, HandCoins } from 'lucide-react';
import { getCurrencySymbol } from '../../context/CurrencyContext';

interface GoalCelebrationModalProps {
    isOpen: boolean;
    onClose: () => void;
    goal: Goal | null;
    onWithdraw: () => void;
    onExtend: () => void;
}

export function GoalCelebrationModal({ isOpen, onClose, goal, onWithdraw, onExtend }: GoalCelebrationModalProps) {
    if (!goal) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title=""
        >
            <div className="text-center space-y-8 pt-4">
                <div className="relative">
                    <div className="absolute inset-0 flex items-center justify-center opacity-50 blur-xl">
                        <div className="w-32 h-32 bg-yellow-400 rounded-full animate-pulse"></div>
                    </div>
                    <div className="relative mx-auto w-24 h-24 bg-gradient-to-br from-yellow-100 to-amber-100 dark:from-yellow-900/30 dark:to-amber-900/30 rounded-full flex items-center justify-center shadow-xl border-4 border-white dark:border-slate-800">
                        <Trophy size={48} className="text-yellow-600 dark:text-yellow-400 drop-shadow-sm" />
                    </div>
                </div>

                <div className="space-y-2">
                    <h2 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
                        ¡Meta Cumplida! 🎉
                    </h2>
                    <p className="text-zinc-600 dark:text-zinc-300 max-w-xs mx-auto leading-relaxed">
                        Has logrado completar <span className="font-bold text-emerald-600 dark:text-emerald-400">"{goal.name}"</span> con un total de:
                    </p>
                    <p className="text-4xl font-black text-emerald-600 dark:text-emerald-400 my-4">
                        {getCurrencySymbol(goal.currency as any || 'PEN')} {goal.current_amount.toLocaleString()}
                    </p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400 italic">
                        Ahora tienes el control total. ¿Qué deseas hacer con tu dinero?
                    </p>
                </div>

                <div className="grid gap-3 pt-2">
                    <Button
                        onClick={() => {
                            onClose()
                            onWithdraw()
                        }}
                        className="h-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl shadow-lg shadow-emerald-500/20 font-bold text-lg group transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
                    >
                        <HandCoins className="mr-2 group-hover:rotate-12 transition-transform" size={22} />
                        Transferir a mi cuenta
                    </Button>

                    <Button
                        variant="outline"
                        onClick={() => {
                            onClose()
                            onExtend()
                        }}
                        className="h-14 border-2 border-zinc-200 hover:border-emerald-200 hover:bg-emerald-50 dark:border-zinc-700 dark:hover:border-emerald-900/50 dark:hover:bg-emerald-900/10 rounded-2xl font-bold text-zinc-700 dark:text-zinc-200"
                    >
                        <TrendingUp className="mr-2" size={20} />
                        Ampliar meta (Seguir ahorrando)
                    </Button>

                    <Button
                        variant="ghost"
                        onClick={onClose}
                        className="h-12 text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300 font-medium rounded-2xl"
                    >
                        Mantener aquí por ahora
                    </Button>
                </div>
            </div>
        </Modal>
    );
}

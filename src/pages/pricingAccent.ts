import { cn } from '@/lib/utils'

export function getPricingAccent(isNext: boolean) {
    const n = isNext
    return {
        root: cn(
            'min-h-screen bg-[#FDFDFD] dark:bg-[#02040a] text-slate-900 dark:text-slate-100 font-sans',
            n ? 'min-h-[100dvh] selection:bg-primary-500/30' : 'selection:bg-emerald-500/30',
        ),
        nav: n
            ? 'fixed w-full z-50 border-b border-primary-950/5 dark:border-white/5 bg-white/80 dark:bg-[#02040a]/80 backdrop-blur-md'
            : 'fixed w-full z-50 border-b border-emerald-950/5 dark:border-white/5 bg-white/80 dark:bg-[#02040a]/80 backdrop-blur-md',
        logoBox: n ? 'h-8 w-8 sm:h-9 sm:w-9 bg-primary-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-primary-600/20' : 'h-8 w-8 sm:h-9 sm:w-9 bg-emerald-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-emerald-600/20',
        logoIcon: n
            ? 'sm:w-[18px] sm:h-[18px] text-primary-100'
            : 'sm:w-[18px] sm:h-[18px] text-emerald-100',
        brandText: n ? 'text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white hidden sm:block' : 'text-lg sm:text-xl font-bold tracking-tight text-emerald-950 dark:text-white hidden sm:block',
        navRegister: n ? 'bg-primary-600 hover:bg-primary-700 text-white rounded-lg px-4 font-semibold' : 'bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4 font-semibold',
        h1: n ? 'text-4xl md:text-6xl font-bold text-slate-900 dark:text-white mb-6 tracking-tight' : 'text-4xl md:text-6xl font-bold text-emerald-950 dark:text-white mb-6 tracking-tight',
        h1Accent: n ? 'text-primary-600' : 'text-emerald-600',
        regionToggleOn: n
            ? 'bg-white dark:bg-primary-600 text-slate-900 dark:text-white shadow-sm'
            : 'bg-white dark:bg-emerald-600 text-slate-900 dark:text-white shadow-sm',
        pwaIconWrap: n
            ? 'h-16 w-16 bg-primary-100 dark:bg-primary-950/40 rounded-full flex items-center justify-center text-primary-600 dark:text-primary-400'
            : 'h-16 w-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400',
        pwaWebBtn: n ? 'w-full h-12 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-lg' : 'w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-lg',
        monthlyCard: n
            ? 'bg-white dark:bg-slate-900/50 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 flex flex-col relative h-full hover:border-primary-500/30 transition-all shadow-sm hover:shadow-xl hover:-translate-y-1 animate-fade-in-up delay-200'
            : 'bg-white dark:bg-slate-900/50 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 flex flex-col relative h-full hover:border-emerald-500/30 transition-all shadow-sm hover:shadow-xl hover:-translate-y-1 animate-fade-in-up delay-200',
        monthlyCheck: n
            ? 'h-4 w-4 rounded-full bg-primary-100 dark:bg-primary-950/40 flex items-center justify-center text-primary-600 dark:text-primary-400 shrink-0'
            : 'h-4 w-4 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0',
        annualCard: n
            ? 'bg-primary-900 dark:bg-gradient-to-b dark:from-primary-950/50 dark:to-[#02040a] rounded-3xl p-6 border-2 border-primary-500 dark:border-primary-500/50 flex flex-col relative h-full transform scale-105 shadow-2xl shadow-primary-900/20 z-10 animate-fade-in-up hover-lift delay-300'
            : 'bg-emerald-900 dark:bg-gradient-to-b dark:from-emerald-950/50 dark:to-[#02040a] rounded-3xl p-6 border-2 border-emerald-500 dark:border-emerald-500/50 flex flex-col relative h-full transform scale-105 shadow-2xl shadow-emerald-900/20 z-10 animate-fade-in-up hover-lift delay-300',
        annualRibbon: n ? 'bg-primary-500 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-lg' : 'bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full shadow-lg',
        annualSub: n ? 'text-primary-100/70 mt-1 text-sm' : 'text-emerald-100/70 mt-1 text-sm',
        annualStrike: n ? 'text-sm text-primary-400/60 line-through' : 'text-sm text-emerald-400/60 line-through',
        annualEquivWrap: n ? 'mt-2 inline-block bg-primary-800/50 rounded-lg px-2 py-1 border border-primary-500/30' : 'mt-2 inline-block bg-emerald-800/50 rounded-lg px-2 py-1 border border-emerald-500/30',
        annualEquivText: n ? 'text-xs text-primary-200 font-medium' : 'text-xs text-emerald-200 font-medium',
        annualFlame: n ? 'text-[10px] font-bold text-primary-950 bg-primary-400 px-2 py-0.5 rounded-sm' : 'text-[10px] font-bold text-emerald-950 bg-emerald-400 px-2 py-0.5 rounded-sm',
        annualListCheck: n ? 'h-5 w-5 rounded-full bg-primary-500 flex items-center justify-center text-primary-950 shrink-0' : 'h-5 w-5 rounded-full bg-emerald-500 flex items-center justify-center text-emerald-950 shrink-0',
        annualCta: n
            ? 'w-full h-12 bg-gradient-to-r from-primary-500 to-primary-400 hover:from-primary-400 hover:to-primary-300 text-primary-950 font-bold rounded-xl shadow-xl shadow-primary-500/20 hover:scale-[1.02] transition-all mt-auto'
            : 'w-full h-12 bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-emerald-950 font-bold rounded-xl shadow-xl shadow-emerald-500/20 hover:scale-[1.02] transition-all mt-auto',
        modalIconWrap: n ? 'mx-auto h-14 w-14 bg-primary-100 dark:bg-primary-950/40 rounded-full flex items-center justify-center mb-4' : 'mx-auto h-14 w-14 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mb-4',
        modalSparkles: n ? 'text-primary-600 dark:text-primary-400' : 'text-emerald-600 dark:text-emerald-400',
        modalLogin: n ? 'flex items-center justify-center gap-2 w-full h-11 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-xl transition-all' : 'flex items-center justify-center gap-2 w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl transition-all',
        modalDash: n ? 'rounded-xl border-2 border-dashed border-primary-200 dark:border-primary-800/50 p-3 space-y-2' : 'rounded-xl border-2 border-dashed border-emerald-200 dark:border-emerald-800/50 p-3 space-y-2',
        modalTrial: n ? 'flex items-start gap-2 bg-primary-50 dark:bg-primary-950/25 rounded-lg px-3 py-2' : 'flex items-start gap-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg px-3 py-2',
        modalTrialText: n ? 'text-xs text-primary-700 dark:text-primary-400 font-medium leading-snug' : 'text-xs text-emerald-700 dark:text-emerald-400 font-medium leading-snug',
    }
}

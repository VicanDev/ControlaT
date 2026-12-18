import { cn } from '@/lib/utils'

/** Acentos marketing (emerald) vs UI Next (primary) en la landing. */
export function getLandingAccent(isNext: boolean) {
    const n = isNext
    return {
        loaderSpin: n ? 'text-primary-500' : 'text-emerald-500',
        pwaRoot: cn(
            'min-h-screen bg-[#0F172A] text-white flex flex-col relative overflow-hidden font-sans',
            n
                ? 'min-h-[100dvh] selection:bg-primary-500/30 pt-[env(safe-area-inset-top,0px)]'
                : 'selection:bg-emerald-500/30',
        ),
        pwaGradMain: n
            ? 'absolute top-[-20%] left-[-20%] w-[140%] h-[140%] bg-gradient-to-br from-primary-900/40 via-[#0F172A] to-blue-900/40 animate-pulse-slow pointer-events-none'
            : 'absolute top-[-20%] left-[-20%] w-[140%] h-[140%] bg-gradient-to-br from-emerald-900/20 via-[#0F172A] to-teal-900/20 animate-pulse-slow pointer-events-none',
        pwaBlob: n ? 'absolute top-0 right-0 w-[300px] h-[300px] bg-primary-500/10 rounded-full blur-[100px]' : 'absolute top-0 right-0 w-[300px] h-[300px] bg-emerald-500/5 rounded-full blur-[100px]',
        pwaLine: n ? 'h-1 w-12 bg-primary-500 rounded-full mx-auto opacity-80' : 'h-1 w-12 bg-emerald-500 rounded-full mx-auto opacity-80',
        pwaHighlight: n ? 'text-primary-400' : 'text-emerald-400',
        pwaShield: n ? 'text-primary-400' : 'text-emerald-400',
        pwaCta: n
            ? 'w-full h-14 bg-gradient-to-r from-primary-600 to-blue-600 hover:from-primary-500 hover:to-blue-500 text-white font-bold text-lg rounded-2xl shadow-xl shadow-primary-900/30 border-t border-white/20 transition-all hover:scale-[1.02] active:scale-[0.98]'
            : 'w-full h-14 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold text-lg rounded-2xl shadow-xl shadow-emerald-900/20 border-t border-white/20 transition-all hover:scale-[1.02] active:scale-[0.98]',
        webRoot: cn(
            'min-h-screen bg-[#FDFDFD] dark:bg-[#02040a] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300',
            n ? 'min-h-[100dvh] selection:bg-primary-500/30' : 'selection:bg-emerald-500/30',
        ),
        ambientGlow: n
            ? 'absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[700px] bg-primary-600/20 dark:bg-primary-500/10 rounded-[100%] blur-[120px] mix-blend-plus-lighter animate-pulse-slow'
            : 'absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[700px] bg-emerald-500/10 dark:bg-emerald-500/10 rounded-[100%] blur-[120px] mix-blend-plus-lighter animate-pulse-slow',
        topBanner: n ? 'relative z-50 bg-gradient-to-r from-primary-700 to-blue-800 text-white px-4 py-3 text-center shadow-lg' : 'relative z-50 bg-gradient-to-r from-emerald-700 to-teal-800 text-white px-4 py-3 text-center shadow-lg',
        topBannerLink: n
            ? 'bg-white text-primary-800 hover:bg-primary-50 px-5 py-2 rounded-full text-sm font-bold transition-all shadow-md hover:scale-105 active:scale-95'
            : 'bg-white text-emerald-800 hover:bg-emerald-50 px-5 py-2 rounded-full text-sm font-bold transition-all shadow-md hover:scale-105 active:scale-95',
        navBar: n
            ? 'sticky top-0 w-full z-50 border-b border-primary-950/5 dark:border-white/5 bg-white/80 dark:bg-[#02040a]/80 backdrop-blur-md'
            : 'sticky top-0 w-full z-50 border-b border-emerald-950/5 dark:border-white/5 bg-white/80 dark:bg-[#02040a]/80 backdrop-blur-md',
        brandWord: n ? 'hidden sm:block text-xl sm:text-2xl font-extrabold tracking-tight font-outfit text-slate-900 dark:text-white' : 'hidden sm:block text-xl sm:text-2xl font-extrabold tracking-tight font-outfit text-emerald-950 dark:text-white',
        ghostNav: n
            ? 'text-primary-900/70 dark:text-primary-100/70 hover:text-primary-900 dark:hover:text-white hover:bg-primary-50 dark:hover:bg-primary-900/20 font-medium px-2 sm:px-4 h-9 text-xs sm:text-sm'
            : 'text-emerald-900/70 dark:text-emerald-100/70 hover:text-emerald-900 dark:hover:text-white hover:bg-emerald-50 dark:hover:bg-emerald-900/20 font-medium px-2 sm:px-4 h-9 text-xs sm:text-sm',
        ghostNavMd: n
            ? 'hidden md:flex text-primary-900/70 dark:text-primary-100/70 hover:text-primary-900 dark:hover:text-white hover:bg-primary-50 dark:hover:bg-primary-900/20 font-medium px-2 sm:px-4 h-9 text-xs sm:text-sm'
            : 'hidden md:flex text-emerald-900/70 dark:text-emerald-100/70 hover:text-emerald-900 dark:hover:text-white hover:bg-emerald-50 dark:hover:bg-emerald-900/20 font-medium px-2 sm:px-4 h-9 text-xs sm:text-sm',
        ghostNavSmOnly: n
            ? 'hidden sm:flex text-primary-900/70 dark:text-primary-100/70 hover:text-primary-900 dark:hover:text-white hover:bg-primary-50 dark:hover:bg-primary-900/20 font-medium px-2 sm:px-4 h-9 text-xs sm:text-sm'
            : 'hidden sm:flex text-emerald-900/70 dark:text-emerald-100/70 hover:text-emerald-900 dark:hover:text-white hover:bg-emerald-50 dark:hover:bg-emerald-900/20 font-medium px-2 sm:px-4 h-9 text-xs sm:text-sm',
        navCta: n
            ? 'bg-gradient-to-r from-primary-600 to-blue-600 hover:from-primary-500 hover:to-blue-500 text-white rounded-lg px-3 sm:px-6 font-semibold shadow-lg shadow-primary-600/20 transition-all hover:scale-[1.02] h-9 text-xs sm:text-sm'
            : 'bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg px-3 sm:px-6 font-semibold shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02] h-9 text-xs sm:text-sm',
        heroPill: n
            ? 'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-800 text-primary-700 dark:text-primary-300 text-xs font-bold uppercase tracking-wide'
            : 'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wide',
        heroPillDot: n ? 'flex h-2 w-2 rounded-full bg-primary-500 animate-pulse' : 'flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse',
        heroTitle: n ? 'text-4xl sm:text-5xl md:text-7xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.1]' : 'text-4xl sm:text-5xl md:text-7xl font-bold tracking-tight text-emerald-950 dark:text-white leading-[1.1]',
        heroGrow: n 
            ? 'bg-clip-text text-transparent bg-gradient-to-r from-primary-500 via-blue-500 to-primary-400 relative inline-block pb-1' 
            : 'bg-clip-text text-transparent bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 relative inline-block pb-1',
        heroSvgUnderline: n ? 'absolute w-full h-2 -bottom-1 left-0 text-primary-200 dark:text-primary-900 -z-10' : 'absolute w-full h-2 -bottom-1 left-0 text-emerald-200 dark:text-emerald-900 -z-10',
        heroLeadBold: n ? 'font-semibold text-primary-800 dark:text-primary-200 block mb-1' : 'font-semibold text-emerald-800 dark:text-emerald-200 block mb-1',
        heroBtnLg: n
            ? 'w-full sm:w-auto h-12 sm:h-14 bg-gradient-to-r from-primary-600 to-blue-600 hover:from-primary-500 hover:to-blue-500 text-white text-base sm:text-lg font-bold rounded-xl shadow-xl shadow-primary-600/25 group hover:scale-[1.02] active:scale-[0.98] transition-transform border-0'
            : 'w-full sm:w-auto h-12 sm:h-14 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-base sm:text-lg font-bold rounded-xl shadow-xl shadow-emerald-600/40 group hover:scale-[1.02] active:scale-[0.98] transition-transform border-0',
        heroTrustBox: n
            ? 'h-12 sm:h-14 flex items-center gap-3 px-4 border-2 border-primary-100 dark:border-primary-900/50 rounded-2xl bg-primary-50/80 dark:bg-white/5 backdrop-blur-sm w-full sm:w-auto justify-center sm:justify-start'
            : 'h-12 sm:h-14 flex items-center gap-3 px-4 border-2 border-emerald-100 dark:border-emerald-900/50 rounded-2xl bg-emerald-50/80 dark:bg-white/5 backdrop-blur-sm w-full sm:w-auto justify-center sm:justify-start',
        heroTrustIcon: n
            ? 'h-10 w-10 rounded-full bg-primary-100 dark:bg-primary-900/40 flex items-center justify-center text-primary-600 dark:text-primary-400 shrink-0'
            : 'h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0',
        heroTrustTitle: n ? 'text-xs font-bold text-primary-700 dark:text-primary-400 uppercase tracking-wide' : 'text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide',
        badgeSoon: n ? 'absolute top-0 right-0 bg-primary-500 text-white text-[8px] font-bold px-2 py-0.5 rounded-bl-lg uppercase tracking-tighter' : 'absolute top-0 right-0 bg-emerald-500 text-white text-[8px] font-bold px-2 py-0.5 rounded-bl-lg uppercase tracking-tighter',
        floatAhorroIcon: n
            ? 'h-10 w-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600'
            : 'h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600',
        floatAhorroAmt: n ? 'text-base font-bold text-primary-600' : 'text-base font-bold text-emerald-600',
        mockShell: n
            ? 'w-full h-full bg-gradient-to-br from-slate-50 to-primary-50/50 dark:from-slate-900 dark:to-primary-900/20 rounded-[2rem] border border-white/50 dark:border-white/10 shadow-2xl p-4 sm:p-6 relative overflow-hidden backdrop-blur-sm'
            : 'w-full h-full bg-gradient-to-br from-slate-50 to-emerald-50/50 dark:from-slate-900 dark:to-emerald-900/20 rounded-[2rem] border border-white/50 dark:border-white/10 shadow-2xl p-4 sm:p-6 relative overflow-hidden backdrop-blur-sm',
        mockGlow: n ? 'absolute -right-20 -top-20 w-80 h-80 bg-primary-500/20 rounded-full blur-[80px]' : 'absolute -right-20 -top-20 w-80 h-80 bg-emerald-500/20 rounded-full blur-[80px]',
        mockArrowIcon: n ? 'p-2 bg-primary-100 dark:bg-primary-900/30 text-primary-600 rounded-full' : 'p-2 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-full',
        mockBarFill: n ? 'h-full bg-primary-500 w-[75%]' : 'h-full bg-emerald-500 w-[75%]',
        mockTileHover: n
            ? 'bg-white dark:bg-black/40 p-4 rounded-3xl border border-white/60 dark:border-white/5 h-32 flex flex-col justify-center items-center gap-2 hover:bg-primary-50 dark:hover:bg-primary-900/10 transition-colors cursor-pointer hover:scale-[1.03] duration-200'
            : 'bg-white dark:bg-black/40 p-4 rounded-3xl border border-white/60 dark:border-white/5 h-32 flex flex-col justify-center items-center gap-2 hover:bg-emerald-50 dark:hover:bg-emerald-900/10 transition-colors cursor-pointer hover:scale-[1.03] duration-200',
        devicePill: n ? 'absolute -top-3 -right-3 text-[8px] bg-primary-500 text-white px-1.5 py-0.5 rounded-full font-bold' : 'absolute -top-3 -right-3 text-[8px] bg-emerald-500 text-white px-1.5 py-0.5 rounded-full font-bold',
        bentoAccent: n ? 'text-primary-500' : 'text-emerald-500',
        bentoZapBox: n
            ? 'h-12 w-12 rounded-2xl bg-primary-100 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center mb-6'
            : 'h-12 w-12 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-6',
        statsBand: n 
            ? 'py-20 bg-gradient-to-br from-primary-900 via-primary-950 to-slate-950 text-white relative overflow-hidden border-y border-white/5' 
            : 'py-20 bg-gradient-to-br from-emerald-900 via-emerald-950 to-[#010805] text-white relative overflow-hidden border-y border-white/5',
        statsCaption: n ? 'text-primary-200/80 text-sm md:text-base font-medium flex items-center justify-center gap-2' : 'text-emerald-200/80 text-sm md:text-base font-medium flex items-center justify-center gap-2',
        statsCaptionRow: n ? 'text-primary-200/80 text-sm md:text-base font-medium flex items-center justify-center gap-1' : 'text-emerald-200/80 text-sm md:text-base font-medium flex items-center justify-center gap-1',
        testimonialCg: n
            ? 'w-11 h-11 rounded-full bg-primary-100 dark:bg-primary-900 flex items-center justify-center font-bold text-primary-700 dark:text-primary-400 text-sm'
            : 'w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center font-bold text-emerald-700 dark:text-emerald-400 text-sm',
        faqChevron: n ? 'text-primary-500' : 'text-emerald-500',
    }
}

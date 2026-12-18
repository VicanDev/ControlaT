import React, { createContext, useContext, useState, useEffect } from 'react'

export type AccentColor = 'blue' | 'purple' | 'emerald' | 'rose' | 'amber' | 'cyan'

interface ThemeContextType {
    theme: 'light' | 'dark'
    toggleTheme: () => void
    accent: AccentColor
    setAccent: (color: AccentColor) => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setTheme] = useState<'light' | 'dark'>('light')
    const [accent, setAccent] = useState<AccentColor>('blue')

    useEffect(() => {
        const savedTheme = localStorage.getItem('app_theme') as 'light' | 'dark'
        if (savedTheme) {
            setTheme(savedTheme)
            document.documentElement.classList.toggle('dark', savedTheme === 'dark')
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            setTheme('dark')
            document.documentElement.classList.add('dark')
        }

        const savedAccent = localStorage.getItem('app_accent') as AccentColor
        if (savedAccent) {
            setAccent(savedAccent)
            document.documentElement.setAttribute('data-accent', savedAccent)
        }
    }, [])

    const toggleTheme = () => {
        const newTheme = theme === 'light' ? 'dark' : 'light'
        setTheme(newTheme)
        document.documentElement.classList.toggle('dark', newTheme === 'dark')
        localStorage.setItem('app_theme', newTheme)
    }

    const changeAccent = (color: AccentColor) => {
        setAccent(color)
        document.documentElement.setAttribute('data-accent', color)
        localStorage.setItem('app_accent', color)
    }

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, accent, setAccent: changeAccent }}>
            {children}
        </ThemeContext.Provider>
    )
}

export function useTheme() {
    const context = useContext(ThemeContext)
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeProvider')
    }
    return context
}

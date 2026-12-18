import React, { createContext, useContext, useState, useEffect } from 'react'

interface PrivacyContextType {
    isPrivacyEnabled: boolean
    togglePrivacy: () => void
}

const PrivacyContext = createContext<PrivacyContextType | undefined>(undefined)

export function PrivacyProvider({ children }: { children: React.ReactNode }) {
    const [isPrivacyEnabled, setIsPrivacyEnabled] = useState(false)

    useEffect(() => {
        const savedPrivacy = localStorage.getItem('app_privacy_mode')
        if (savedPrivacy === 'true') {
            setIsPrivacyEnabled(true)
        }
    }, [])

    const togglePrivacy = () => {
        setIsPrivacyEnabled(prev => {
            const newState = !prev
            localStorage.setItem('app_privacy_mode', String(newState))
            return newState
        })
    }

    return (
        <PrivacyContext.Provider value={{ isPrivacyEnabled, togglePrivacy }}>
            {children}
        </PrivacyContext.Provider>
    )
}

export function usePrivacy() {
    const context = useContext(PrivacyContext)
    if (context === undefined) {
        throw new Error('usePrivacy must be used within a PrivacyProvider')
    }
    return context
}

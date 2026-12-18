import { useState, useEffect } from 'react'
import { transactionService } from '../services/transactions'
import type { Transaction } from '../types'

export function useAutoCategory(description: string) {
    const [suggestedCategoryId, setSuggestedCategoryId] = useState<string | null>(null)
    const [history, setHistory] = useState<Transaction[]>([])

    useEffect(() => {
        // Load history once
        loadHistory()
    }, [])

    const loadHistory = async () => {
        try {
            // Get recent transactions to learn patterns
            const data = await transactionService.getTransactions()
            setHistory(data)
        } catch (error) {
            console.error('Failed to load history for auto-categorization')
        }
    }

    useEffect(() => {
        if (!description || description.length < 3 || history.length === 0) {
            setSuggestedCategoryId(null)
            return
        }

        const lowerDesc = description.toLowerCase()

        // 1. Exact match attempt
        const exactMatch = history.find(t =>
            t.description.toLowerCase() === lowerDesc && t.category_id
        )

        if (exactMatch) {
            setSuggestedCategoryId(exactMatch.category_id)
            return
        }

        // 2. Contains match (e.g. "Uber Trip" matches "Uber")
        // We look for the most frequent category for this keyword? 
        // Or just the most recent one. Most recent is easier and usually correct.
        const fuzzyMatch = history.find(t =>
            (lowerDesc.includes(t.description.toLowerCase()) || t.description.toLowerCase().includes(lowerDesc))
            && t.category_id
        )

        if (fuzzyMatch) {
            setSuggestedCategoryId(fuzzyMatch.category_id)
        } else {
            setSuggestedCategoryId(null)
        }

    }, [description, history])

    return suggestedCategoryId
}

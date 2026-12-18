
import { useQuery } from '@tanstack/react-query'
import { transactionService } from '../services/transactions'
import type { Category } from '../types'

export function useCategories(userId: string | undefined) {
    return useQuery<Category[], Error>({
        queryKey: ['categories', userId],
        queryFn: () => (userId ? transactionService.getCategories(userId) : Promise.resolve([])),
        enabled: !!userId,
        staleTime: 1000 * 60 * 5, // Categories change less frequently
        refetchOnWindowFocus: true,
    })
}

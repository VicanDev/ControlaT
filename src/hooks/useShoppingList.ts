// =====================================================
// useShoppingList - Listas de compras con React Query
// Optimistic updates para checkboxes y mutaciones
// =====================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { shoppingService } from '../services/shopping'
import type { ShoppingList, ShoppingItem } from '../types/shopping'
import { useAuth } from '../context/AuthContext'

/**
 * Hook para listas de compras (vista principal)
 */
export function useShoppingLists(world: 'personal' | 'joint' = 'personal') {
    const queryClient = useQueryClient()
    const { user } = useAuth()

    const query = useQuery({
        queryKey: ['shopping-lists', user?.id, world],
        queryFn: () => shoppingService.getLists(world),
        staleTime: 10 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: true,
        enabled: !!user?.id,
        retry: 2,
    })

    const createMutation = useMutation({
        mutationFn: ({
            name,
            currency,
            scheduled_date,
            world: mutationWorld,
        }: {
            name: string
            currency: string
            scheduled_date?: string
            world: 'personal' | 'joint'
        }) => shoppingService.createList(name, currency, scheduled_date, mutationWorld),
        onSuccess: (newList) => {
            if (newList.world === world && user?.id) {
                queryClient.setQueryData<ShoppingList[]>(
                    ['shopping-lists', user.id, world],
                    (old = []) => [newList, ...old]
                )
            }
        },
    })

    const updateMutation = useMutation({
        mutationFn: ({
            id,
            updates,
        }: {
            id: string
            updates: Partial<ShoppingList>
        }) => shoppingService.updateList(id, updates),
        onSuccess: (updatedList) => {
            if (user?.id) {
                queryClient.setQueryData<ShoppingList[]>(
                    ['shopping-lists', user.id, world],
                    (old = []) => old.map((l) => (l.id === updatedList.id ? updatedList : l))
                )
            }
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => shoppingService.deleteList(id),
        onSuccess: (_, id) => {
            if (user?.id) {
                queryClient.setQueryData<ShoppingList[]>(
                    ['shopping-lists', user.id, world],
                    (old = []) => old.filter((l) => l.id !== id)
                )
            }
        },
    })

    const duplicateMutation = useMutation({
        mutationFn: ({ listId, newName }: { listId: string; newName?: string }) =>
            shoppingService.duplicateList(listId, newName),
        onSuccess: (newList) => {
            if (user?.id) {
                queryClient.setQueryData<ShoppingList[]>(
                    ['shopping-lists', user.id, world],
                    (old = []) => [newList, ...old]
                )
            }
        },
    })

    return {
        lists: query.data ?? [],
        isLoading: query.isLoading,
        refetch: query.refetch,
        createList: createMutation.mutateAsync,
        updateList: (id: string, updates: Partial<ShoppingList>) => updateMutation.mutateAsync({ id, updates }),
        duplicateList: (listId: string, newName?: string) => duplicateMutation.mutateAsync({ listId, newName }),
        deleteList: deleteMutation.mutateAsync,
    }
}

/**
 * Hook para ítems de una lista (modo detalle)
 */
export function useShoppingListItems(listId: string | null) {
    const queryClient = useQueryClient()

    const query = useQuery({
        queryKey: ['shopping-items', listId],
        queryFn: () => shoppingService.getItems(listId!),
        enabled: !!listId,
        staleTime: 10 * 1000,
        gcTime: 2 * 60 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })

    const updateMutation = useMutation({
        mutationFn: ({ id, updates }: { id: string; updates: Partial<ShoppingItem> }) =>
            shoppingService.updateItem(id, updates),
        onMutate: async ({ id, updates }) => {
            if (!listId) return
            await queryClient.cancelQueries({ queryKey: ['shopping-items', listId] })
            const prev = queryClient.getQueryData<ShoppingItem[]>(['shopping-items', listId])
            queryClient.setQueryData<ShoppingItem[]>(['shopping-items', listId], (old = []) =>
                old.map((i) => (i.id === id ? { ...i, ...updates } : i))
            )
            return { prev }
        },
        onError: (_, _vars, ctx) => {
            if (ctx?.prev && listId) {
                queryClient.setQueryData(['shopping-items', listId], ctx.prev)
            }
        },
        onSettled: () => {
            if (listId) queryClient.invalidateQueries({ queryKey: ['shopping-items', listId] })
        },
    })

    const addMutation = useMutation({
        mutationFn: (item: Omit<ShoppingItem, 'id' | 'created_at' | 'is_checked' | 'real_price'>) =>
            shoppingService.addItem(item),
        onSuccess: (newItem) => {
            if (!listId) return
            queryClient.setQueryData<ShoppingItem[]>(['shopping-items', listId], (old = []) => [
                ...old,
                newItem,
            ])
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => shoppingService.deleteItem(id),
        onMutate: async (id) => {
            if (!listId) return
            await queryClient.cancelQueries({ queryKey: ['shopping-items', listId] })
            const prev = queryClient.getQueryData<ShoppingItem[]>(['shopping-items', listId])
            queryClient.setQueryData<ShoppingItem[]>(['shopping-items', listId], (old = []) =>
                old.filter((i) => i.id !== id)
            )
            return { prev }
        },
        onError: (_err, _id, ctx) => {
            if (ctx?.prev && listId) {
                queryClient.setQueryData(['shopping-items', listId], ctx.prev)
            }
        },
        onSettled: () => {
            if (listId) queryClient.invalidateQueries({ queryKey: ['shopping-items', listId] })
        },
    })

    const updateItem = (id: string, updates: Partial<ShoppingItem>) =>
        updateMutation.mutateAsync({ id, updates })

    const addItem = (item: Omit<ShoppingItem, 'id' | 'created_at' | 'is_checked' | 'real_price'>) =>
        addMutation.mutateAsync(item)

    const deleteItem = (id: string) => deleteMutation.mutateAsync(id)

    return {
        items: query.data ?? [],
        isLoading: query.isLoading,
        refetch: query.refetch,
        updateItem,
        addItem,
        deleteItem,
        queryKey: ['shopping-items', listId],
    }
}

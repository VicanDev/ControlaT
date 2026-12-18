/**
 * Hook para recordatorios genéricos (React Query)
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { reminderService, type CreateReminderInput, type UpdateReminderInput } from '../services/reminders'

const QUERY_KEY = ['reminders'] as const

export function useReminders(world?: 'personal' | 'joint', familyUserIds?: string[]) {
    const { user } = useAuth()
    const queryClient = useQueryClient()

    const { data: reminders = [], isLoading, isError } = useQuery({
        queryKey: [...QUERY_KEY, user?.id, world, familyUserIds],
        queryFn: () => reminderService.getAll(user!.id, world, familyUserIds),
        enabled: !!user?.id,
        staleTime: 10 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })

    const createMutation = useMutation({
        mutationFn: (input: CreateReminderInput) => reminderService.create(user!.id, input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })

    const updateMutation = useMutation({
        mutationFn: ({ id, input }: { id: string; input: UpdateReminderInput }) =>
            reminderService.update(id, input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => reminderService.delete(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })

    const markCompletedMutation = useMutation({
        mutationFn: (id: string) => reminderService.markCompleted(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
    })

    return {
        reminders,
        isLoading,
        isError,
        create: createMutation.mutateAsync,
        update: updateMutation.mutateAsync,
        delete: deleteMutation.mutateAsync,
        markCompleted: markCompletedMutation.mutateAsync,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    }
}

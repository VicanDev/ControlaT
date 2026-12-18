export type MissionAction =
    | 'ADD_EXPENSE'
    | 'CREATE_CATEGORY'
    | 'ADD_INCOME'
    | 'EDIT_TRANSACTION'
    | 'CREATE_GOAL'
    | 'ADD_SAVINGS'
    | 'CREATE_DEBT'
    | 'PAY_DEBT'
    | 'ADD_EXPENSE_LOVE'
    | 'FILTER_TRANSACTIONS'
    | 'CREATE_SHOPPING_LIST'
    | 'COMPLETE_SHOPPING_ITEM'
    | 'EXPORT_PDF'
    | 'EXPORT_EXCEL'
    | 'VISIT_EVENTS'
    | 'CREATE_FUTURE_INCOME'
    | 'VISIT_ANALYSIS'
    | 'SHARE_ACHIEVEMENT'
    | 'USE_CHATBOT'

export interface Mission {
    id: string
    day: number
    title: string
    description: string
    targetAction: MissionAction
    countRequired: number // How many times? (e.g. 3 expenses)
    xp: number // Added for progression
    isCompleted?: boolean
    isClaimed?: boolean
    progress?: number
}

export interface GameState {
    currentDay: number // 1 to 10
    startDate: string // ISO Date string of when they started (or Feb 10 fixed)
    completedMissions: string[] // IDs of completed missions
    claimedMissions: string[] // IDs of missions with rewards claimed
    missionProgress: Record<string, number> // ID -> current count
    hasSeenIntro: boolean
    hasClaimedPrize: boolean
    hasFailed: boolean
}

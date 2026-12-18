import type { CurrencyCode } from './index';

export interface Event {
    id: string;
    user_id: string;
    name: string;
    icon: string;
    budget: number | null;
    currency: CurrencyCode;
    start_date: string | null;
    end_date: string | null;
    status: 'active' | 'archived';
    created_at: string;
    world?: 'personal' | 'joint';
}

export interface CreateEventDTO {
    name: string;
    icon?: string;
    budget?: number;
    currency: CurrencyCode;
    start_date?: string;
    end_date?: string;
    user_id: string;
    world?: 'personal' | 'joint';
}

export interface UpdateEventDTO {
    name?: string;
    icon?: string;
    budget?: number;
    currency?: CurrencyCode;
    start_date?: string;
    end_date?: string;
    status?: 'active' | 'archived';
}

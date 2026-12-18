package lat.contro.app.di

import dagger.hilt.EntryPoint
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.TransactionRepository

@EntryPoint
@InstallIn(SingletonComponent::class)
interface WidgetEntryPoint {
    fun accountRepository(): AccountRepository
    fun transactionRepository(): TransactionRepository
    fun budgetRepository(): BudgetRepository
    fun debtRepository(): DebtRepository
}

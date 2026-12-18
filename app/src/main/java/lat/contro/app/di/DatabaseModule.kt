package lat.contro.app.di

import android.content.Context
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import lat.contro.app.data.local.ControlaTDatabase
import lat.contro.app.data.local.dao.AccountDao
import lat.contro.app.data.local.dao.BudgetDao
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.dao.DebtDao
import lat.contro.app.data.local.dao.DebtPaymentDao
import lat.contro.app.data.local.dao.GoalDao
import lat.contro.app.data.local.dao.GoalLogDao
import lat.contro.app.data.local.dao.SubscriptionDao
import lat.contro.app.data.local.dao.TransactionDao
import lat.contro.app.data.local.dao.ShoppingListDao
import lat.contro.app.data.local.dao.ShoppingItemDao
import lat.contro.app.data.local.dao.UserGamificationDao
import lat.contro.app.data.local.dao.EventDao
import lat.contro.app.data.local.dao.ReminderDao
import lat.contro.app.data.local.dao.AgentInsightDao
import lat.contro.app.data.local.dao.AccountSnapshotDao
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DatabaseModule {

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): ControlaTDatabase {
        return ControlaTDatabase.getDatabase(context)
    }

    @Provides
    fun provideTransactionDao(database: ControlaTDatabase): TransactionDao {
        return database.transactionDao()
    }

    @Provides
    fun provideCategoryDao(database: ControlaTDatabase): CategoryDao {
        return database.categoryDao()
    }

    @Provides
    fun provideAccountDao(database: ControlaTDatabase): AccountDao {
        return database.accountDao()
    }

    @Provides
    fun provideDebtDao(database: ControlaTDatabase): DebtDao {
        return database.debtDao()
    }

    @Provides
    fun provideDebtPaymentDao(database: ControlaTDatabase): DebtPaymentDao {
        return database.debtPaymentDao()
    }

    @Provides
    fun provideBudgetDao(database: ControlaTDatabase): BudgetDao {
        return database.budgetDao()
    }

    @Provides
    fun provideSubscriptionDao(database: ControlaTDatabase): SubscriptionDao {
        return database.subscriptionDao()
    }

    @Provides
    fun provideGoalDao(database: ControlaTDatabase): GoalDao {
        return database.goalDao()
    }

    @Provides
    fun provideGoalLogDao(database: ControlaTDatabase): GoalLogDao {
        return database.goalLogDao()
    }

    @Provides
    fun provideShoppingListDao(database: ControlaTDatabase): ShoppingListDao {
        return database.shoppingListDao()
    }

    @Provides
    fun provideShoppingItemDao(database: ControlaTDatabase): ShoppingItemDao {
        return database.shoppingItemDao()
    }

    @Provides
    fun provideUserGamificationDao(database: ControlaTDatabase): UserGamificationDao {
        return database.userGamificationDao()
    }

    @Provides
    fun provideEventDao(database: ControlaTDatabase): EventDao {
        return database.eventDao()
    }

    @Provides
    fun provideReminderDao(database: ControlaTDatabase): ReminderDao {
        return database.reminderDao()
    }

    @Provides
    @Singleton
    fun provideAgentInsightDaoFromDb(database: ControlaTDatabase): AgentInsightDao {
        return database.agentInsightDao()
    }

    @Provides
    fun provideAccountSnapshotDao(database: ControlaTDatabase): AccountSnapshotDao {
        return database.accountSnapshotDao()
    }
}

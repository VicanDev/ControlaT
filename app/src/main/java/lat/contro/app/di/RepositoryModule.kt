package lat.contro.app.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import lat.contro.app.data.local.dao.AccountDao
import lat.contro.app.data.local.dao.BudgetDao
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.dao.DebtDao
import lat.contro.app.data.local.dao.DebtPaymentDao
import lat.contro.app.data.local.dao.GoalDao
import lat.contro.app.data.local.dao.GoalLogDao
import lat.contro.app.data.local.dao.SubscriptionDao
import lat.contro.app.data.local.dao.TransactionDao
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.GoalRepository
import lat.contro.app.data.repository.SubscriptionRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.data.local.dao.AccountSnapshotDao
import lat.contro.app.data.repository.SnapshotRepository
import lat.contro.app.data.local.dao.EventDao
import lat.contro.app.data.repository.EventRepository
import lat.contro.app.data.local.dao.ReminderDao
import lat.contro.app.data.repository.ReminderRepository
import lat.contro.app.data.repository.ReferralRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.local.dao.AgentInsightDao
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.usecase.RunAgentsUseCase
import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object RepositoryModule {

    @Provides
    @Singleton
    fun provideTransactionRepository(
        database: lat.contro.app.data.local.ControlaTDatabase,
        accountRepository: AccountRepository,
        jointAccountRepository: JointAccountRepository
    ): TransactionRepository {
        return TransactionRepository(database, accountRepository, jointAccountRepository)
    }

    @Provides
    @Singleton
    fun provideAccountRepository(
        accountDao: AccountDao,
        jointAccountRepository: JointAccountRepository
    ): AccountRepository {
        return AccountRepository(accountDao, jointAccountRepository)
    }

    @Provides
    @Singleton
    fun provideCategoryRepository(
        categoryDao: CategoryDao
    ): CategoryRepository {
        return CategoryRepository(categoryDao)
    }

    @Provides
    @Singleton
    fun provideDebtRepository(
        debtDao: DebtDao,
        debtPaymentDao: DebtPaymentDao,
        categoryDao: CategoryDao,
        transactionRepository: TransactionRepository,
        accountRepository: AccountRepository
    ): DebtRepository {
        return DebtRepository(
            debtDao,
            debtPaymentDao,
            categoryDao,
            transactionRepository,
            accountRepository
        )
    }

    @Provides
    @Singleton
    fun provideBudgetRepository(
        budgetDao: BudgetDao,
        categoryDao: CategoryDao,
        transactionDao: TransactionDao
    ): BudgetRepository {
        return BudgetRepository(budgetDao, categoryDao, transactionDao)
    }

    @Provides
    @Singleton
    fun provideSubscriptionRepository(
        subscriptionDao: SubscriptionDao,
        categoryDao: CategoryDao,
        transactionRepository: TransactionRepository,
        accountRepository: AccountRepository,
        profileRepository: ProfileRepository
    ): SubscriptionRepository {
        return SubscriptionRepository(
            subscriptionDao,
            categoryDao,
            transactionRepository,
            accountRepository,
            profileRepository
        )
    }

    @Provides
    @Singleton
    fun provideGoalRepository(
        goalDao: GoalDao,
        goalLogDao: GoalLogDao,
        categoryDao: CategoryDao,
        transactionRepository: TransactionRepository,
        accountRepository: AccountRepository
    ): GoalRepository {
        return GoalRepository(
            goalDao,
            goalLogDao,
            categoryDao,
            transactionRepository,
            accountRepository
        )
    }

    @Provides
    @Singleton
    fun provideShoppingRepository(
        shoppingListDao: lat.contro.app.data.local.dao.ShoppingListDao,
        shoppingItemDao: lat.contro.app.data.local.dao.ShoppingItemDao,
        categoryDao: CategoryDao,
        transactionRepository: TransactionRepository,
        accountRepository: AccountRepository
    ): lat.contro.app.data.repository.ShoppingRepository {
        return lat.contro.app.data.repository.ShoppingRepository(
            shoppingListDao,
            shoppingItemDao,
            categoryDao,
            transactionRepository,
            accountRepository
        )
    }

    @Provides
    @Singleton
    fun provideGamificationRepository(
        userGamificationDao: lat.contro.app.data.local.dao.UserGamificationDao
    ): lat.contro.app.data.repository.GamificationRepository {
        return lat.contro.app.data.repository.GamificationRepository(userGamificationDao)
    }

    @Provides
    @Singleton
    fun provideEventRepository(
        eventDao: EventDao,
        transactionDao: TransactionDao
    ): EventRepository {
        return EventRepository(eventDao, transactionDao)
    }

    @Provides
    @Singleton
    fun provideReminderRepository(
        reminderDao: ReminderDao,
        @ApplicationContext context: Context
    ): ReminderRepository {
        return ReminderRepository(reminderDao, context)
    }

    @Provides
    @Singleton
    fun provideReferralRepository(): ReferralRepository {
        return ReferralRepository()
    }

    @Provides
    @Singleton
    fun provideSnapshotRepository(
        accountSnapshotDao: AccountSnapshotDao,
        jointAccountRepository: JointAccountRepository
    ): SnapshotRepository {
        return SnapshotRepository(accountSnapshotDao, jointAccountRepository)
    }

    @Provides
    @Singleton
    fun provideJointAccountRepository(): JointAccountRepository {
        return JointAccountRepository()
    }

    @Provides
    @Singleton
    fun provideProfileRepository(
        @ApplicationContext context: Context
    ): ProfileRepository {
        return ProfileRepository(context)
    }

    @Provides
    @Singleton
    fun provideSyncManager(
        transactionRepository: TransactionRepository,
        accountRepository: AccountRepository,
        debtRepository: DebtRepository,
        budgetRepository: BudgetRepository,
        goalRepository: GoalRepository,
        subscriptionRepository: SubscriptionRepository,
        categoryRepository: CategoryRepository,
        snapshotRepository: SnapshotRepository,
        shoppingRepository: lat.contro.app.data.repository.ShoppingRepository,
        eventRepository: EventRepository,
        reminderRepository: ReminderRepository,
        jointAccountRepository: JointAccountRepository
    ): lat.contro.app.data.sync.SyncManager = lat.contro.app.data.sync.SyncManager(
        transactionRepository = transactionRepository,
        accountRepository = accountRepository,
        debtRepository = debtRepository,
        budgetRepository = budgetRepository,
        goalRepository = goalRepository,
        subscriptionRepository = subscriptionRepository,
        categoryRepository = categoryRepository,
        snapshotRepository = snapshotRepository,
        shoppingRepository = shoppingRepository,
        eventRepository = eventRepository,
        reminderRepository = reminderRepository,
        jointAccountRepository = jointAccountRepository
    )

    @Provides
    @Singleton
    fun provideRunAgentsUseCase(
        agents: Set<@JvmSuppressWildcards FinancialAgent>,
        agentInsightDao: AgentInsightDao,
        transactionRepository: TransactionRepository,
        accountRepository: AccountRepository,
        debtRepository: DebtRepository,
        subscriptionRepository: SubscriptionRepository,
        goalRepository: GoalRepository,
        categoryRepository: CategoryRepository
    ): RunAgentsUseCase = RunAgentsUseCase(
        agents = agents,
        agentInsightDao = agentInsightDao,
        transactionRepository = transactionRepository,
        accountRepository = accountRepository,
        subscriptionRepository = subscriptionRepository,
        goalRepository = goalRepository,
        categoryRepository = categoryRepository,
        debtRepository = debtRepository
    )
    @Provides
    @Singleton
    fun provideAnnouncementRepository(): lat.contro.app.data.repository.AnnouncementRepository {
        return lat.contro.app.data.repository.AnnouncementRepository()
    }
}

package lat.contro.app.data.local

import android.content.Context
import lat.contro.app.BuildConfig
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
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
import lat.contro.app.data.local.entity.AccountEntity
import lat.contro.app.data.local.entity.BudgetEntity
import lat.contro.app.data.local.entity.CategoryEntity
import lat.contro.app.data.local.entity.DebtEntity
import lat.contro.app.data.local.entity.DebtPaymentEntity
import lat.contro.app.data.local.entity.GoalEntity
import lat.contro.app.data.local.entity.GoalLogEntity
import lat.contro.app.data.local.entity.SubscriptionEntity
import lat.contro.app.data.local.entity.TransactionEntity
import lat.contro.app.data.local.entity.ShoppingListEntity
import lat.contro.app.data.local.entity.ShoppingItemEntity
import lat.contro.app.data.local.entity.UserGamificationEntity
import lat.contro.app.data.local.entity.EventEntity
import lat.contro.app.data.local.entity.ReminderEntity
import lat.contro.app.data.local.entity.AgentInsightEntity
import lat.contro.app.data.local.entity.AccountSnapshotEntity

import androidx.room.TypeConverters
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import lat.contro.app.data.local.entity.Converters

val MIGRATION_15_16 = object : Migration(15, 16) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE goals ADD COLUMN isAutoSave INTEGER NOT NULL DEFAULT 0")
        db.execSQL("ALTER TABLE goals ADD COLUMN autoSaveAmount REAL DEFAULT NULL")
        db.execSQL("ALTER TABLE goals ADD COLUMN autoSaveFrequency TEXT DEFAULT 'monthly'")
        db.execSQL("ALTER TABLE goals ADD COLUMN autoSaveDay INTEGER DEFAULT 1")
        db.execSQL("ALTER TABLE goals ADD COLUMN autoSaveAccountId TEXT DEFAULT NULL")
        db.execSQL("ALTER TABLE goals ADD COLUMN autoSaveLastExecuted TEXT DEFAULT NULL")
        db.execSQL("ALTER TABLE goals ADD COLUMN partnerIsAutoSave INTEGER NOT NULL DEFAULT 0")
        db.execSQL("ALTER TABLE goals ADD COLUMN partnerAutoSaveAmount REAL DEFAULT NULL")
        db.execSQL("ALTER TABLE goals ADD COLUMN partnerAutoSaveFrequency TEXT DEFAULT 'monthly'")
        db.execSQL("ALTER TABLE goals ADD COLUMN partnerAutoSaveDay INTEGER DEFAULT 1")
        db.execSQL("ALTER TABLE goals ADD COLUMN partnerAutoSaveAccountId TEXT DEFAULT NULL")
        db.execSQL("ALTER TABLE goals ADD COLUMN partnerAutoSaveLastExecuted TEXT DEFAULT NULL")
    }
}

val MIGRATION_16_17 = object : Migration(16, 17) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("""
            CREATE TABLE IF NOT EXISTS `subscriptions_new` (
                `id` TEXT NOT NULL PRIMARY KEY,
                `createdAt` TEXT,
                `userId` TEXT NOT NULL,
                `categoryId` TEXT,
                `description` TEXT NOT NULL,
                `amount` REAL NOT NULL,
                `billingDay` INTEGER NOT NULL,
                `billingMonth` INTEGER,
                `active` INTEGER NOT NULL,
                `frequency` TEXT NOT NULL,
                `nextPaymentDate` TEXT,
                `lastPaymentDate` TEXT,
                `currency` TEXT NOT NULL,
                `world` TEXT NOT NULL,
                `isSynced` INTEGER NOT NULL DEFAULT 1
            )
        """.trimIndent())
        db.execSQL("""
            INSERT INTO `subscriptions_new` (`id`, `createdAt`, `userId`, `categoryId`, `description`, `amount`, `billingDay`, `billingMonth`, `active`, `frequency`, `nextPaymentDate`, `lastPaymentDate`, `currency`, `world`, `isSynced`)
            SELECT `id`, `createdAt`, `userId`, `categoryId`, `description`, `amount`, `billingDay`, `billingMonth`, `active`, `frequency`, `nextPaymentDate`, `lastPaymentDate`, `currency`, `world`, `isSynced`
            FROM `subscriptions`
        """.trimIndent())
        db.execSQL("DROP TABLE IF EXISTS `subscriptions`")
        db.execSQL("ALTER TABLE `subscriptions_new` RENAME TO `subscriptions`")
    }
}

@Database(
    entities = [
        TransactionEntity::class,
        CategoryEntity::class,
        AccountEntity::class,
        DebtEntity::class,
        DebtPaymentEntity::class,
        BudgetEntity::class,
        SubscriptionEntity::class,
        GoalEntity::class,
        GoalLogEntity::class,
        ShoppingListEntity::class,
        ShoppingItemEntity::class,
        UserGamificationEntity::class,
        EventEntity::class,
        ReminderEntity::class,
        AgentInsightEntity::class,
        AccountSnapshotEntity::class
    ],
    version = 19,
    exportSchema = false
)
@TypeConverters(Converters::class)
abstract class ControlaTDatabase : RoomDatabase() {
    abstract fun transactionDao(): TransactionDao
    abstract fun categoryDao(): CategoryDao
    abstract fun accountDao(): AccountDao
    abstract fun debtDao(): DebtDao
    abstract fun debtPaymentDao(): DebtPaymentDao
    abstract fun budgetDao(): BudgetDao
    abstract fun subscriptionDao(): SubscriptionDao
    abstract fun goalDao(): GoalDao
    abstract fun goalLogDao(): GoalLogDao
    abstract fun shoppingListDao(): ShoppingListDao
    abstract fun shoppingItemDao(): ShoppingItemDao
    abstract fun userGamificationDao(): UserGamificationDao
    abstract fun eventDao(): EventDao
    abstract fun reminderDao(): ReminderDao
    abstract fun agentInsightDao(): AgentInsightDao
    abstract fun accountSnapshotDao(): AccountSnapshotDao

    companion object {
        @Volatile
        private var INSTANCE: ControlaTDatabase? = null

        fun getDatabase(context: Context): ControlaTDatabase {
            return INSTANCE ?: synchronized(this) {
                val builder = Room.databaseBuilder(
                    context.applicationContext,
                    ControlaTDatabase::class.java,
                    "controlat_offline_db"
                ).addMigrations(MIGRATION_15_16, MIGRATION_16_17)
                .fallbackToDestructiveMigration()

                val instance = builder.build()
                INSTANCE = instance
                instance
            }
        }
    }
}

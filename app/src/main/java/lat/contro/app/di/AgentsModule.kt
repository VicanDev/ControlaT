package lat.contro.app.di

import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.impl.CashFlowGuardianAgent
import lat.contro.app.domain.agents.impl.CategoryDriftDetectorAgent
import lat.contro.app.domain.agents.impl.CurrencySyncAgent
import lat.contro.app.domain.agents.impl.DataSentinelAgent
import lat.contro.app.domain.agents.impl.LeakAuditorAgent
import lat.contro.app.domain.agents.impl.OnboardingGuideAgent
import lat.contro.app.domain.agents.impl.PredictiveRebalancingAgent
import lat.contro.app.domain.agents.impl.RunwayGuardianAgent
import lat.contro.app.domain.agents.impl.SmartGoalAdjusterAgent
import lat.contro.app.domain.agents.impl.SubscriptionBundlerAgent
import lat.contro.app.domain.agents.impl.SubscriptionConciergeAgent
import javax.inject.Singleton

/**
 * =====================================================
 * DI MODULE: AGENTES FINANCIEROS
 * Registra los 11 agentes del Dream Team como un Set<FinancialAgent>
 * mediante Hilt Multibinding (@IntoSet).
 * 
 * El RunAgentsUseCase los recibe como Set<FinancialAgent> y los
 * ejecuta en paralelo sin saber de qué clase concreta son.
 * Agregar un nuevo agente = solo agregar un @Binds @IntoSet aquí.
 * =====================================================
 */
@Module
@InstallIn(SingletonComponent::class)
abstract class AgentsModule {

    @Binds @IntoSet @Singleton
    abstract fun bindDataSentinel(agent: DataSentinelAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindLeakAuditor(agent: LeakAuditorAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindCategoryDriftDetector(agent: CategoryDriftDetectorAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindRunwayGuardian(agent: RunwayGuardianAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindCashFlowGuardian(agent: CashFlowGuardianAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindPredictiveRebalancing(agent: PredictiveRebalancingAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindSmartGoalAdjuster(agent: SmartGoalAdjusterAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindSubscriptionConcierge(agent: SubscriptionConciergeAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindSubscriptionBundler(agent: SubscriptionBundlerAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindCurrencySync(agent: CurrencySyncAgent): FinancialAgent

    @Binds @IntoSet @Singleton
    abstract fun bindOnboardingGuide(agent: OnboardingGuideAgent): FinancialAgent
}

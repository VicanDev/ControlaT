package lat.contro.app.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import io.github.jan.supabase.SupabaseClient
import lat.contro.app.data.remote.SupabaseClient as AppSupabaseClient
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object NetworkModule {

    @Provides
    @Singleton
    fun provideSupabaseClient(): SupabaseClient {
        // Aprovechamos la inicialización ya existente en AppSupabaseClient
        return AppSupabaseClient.client
    }
}

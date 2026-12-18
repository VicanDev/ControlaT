# Supabase
-keep class io.github.jan.supabase.** { *; }
-keepclassmembers class io.github.jan.supabase.** { *; }

# Ktor
-dontwarn java.lang.management.**
-keep class io.ktor.** { *; }
-keepclassmembers class io.ktor.** { *; }
-keep class * implements io.ktor.client.engine.HttpClientEngineContainer { *; }
-keep class io.ktor.client.engine.android.** { *; }

# Kotlinx Serialization
-keepattributes *Annotation*, InnerClasses
-keep class kotlinx.serialization.** { *; }
-keepclassmembers class kotlinx.serialization.** { *; }
-keep class lat.contro.app.domain.model.** { *; }

# Coroutines
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}
-keepclassmembernames class kotlinx.** {
    volatile <fields>;
}

# Credential Manager (Google Sign In)
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }

# Androidx Lifecycle
-keep class androidx.lifecycle.** { *; }

# Hilt and Dagger
-keep,allowobfuscation,allowshrinking interface dagger.hilt.internal.GeneratedComponent
-keep class dagger.hilt.android.internal.managers.ViewComponentManager$FragmentContextWrapper { *; }

# Strip Android Logs in release builds
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
    public static int w(...);
    public static int e(...);
    public static int wtf(...);
}

# Strip stack traces in release builds
-assumenosideeffects class java.lang.Throwable {
    public void printStackTrace();
}


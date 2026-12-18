package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class UserProfile(
    val id: String,
    val email: String? = null,
    @SerialName("is_premium") val isPremium: Boolean? = false,
    @SerialName("is_admin") val isAdmin: Boolean? = false,
    @SerialName("plan_type") val planType: String? = "free",
    @SerialName("subscription_end_date") val subscriptionEndDate: String? = null,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("has_seen_tutorial") val hasSeenTutorial: Boolean? = false,
    @SerialName("has_seen_onboarding") val hasSeenOnboarding: Boolean? = false,
    @SerialName("is_expert_mode") val isExpertMode: Boolean? = null,
    @SerialName("full_name") val fullName: String? = null,
    val currency: String? = null,
    @SerialName("savings_goal") val savingsGoal: Long? = null,
    val occupation: String? = null,
    @SerialName("avatar_url") val avatarUrl: String? = null,
    val country: String? = null,
    @SerialName("ref_code") val refCode: String? = null,
    @SerialName("plan_tier") val planTier: String? = null,
    @SerialName("subscription_tier") val subscriptionTier: String? = null,
    @SerialName("subscription_source") val subscriptionSource: String? = null,
    @SerialName("whatsapp_phone") val whatsappPhone: String? = null,
    @SerialName("whatsapp_linked_at") val whatsappLinkedAt: String? = null
)

fun UserProfile.isTrialActive(): Boolean {
    if (planType == "Prueba14" || planType == "Prueba30" || (planType == "Free" && subscriptionEndDate != null)) {
        val endDateStr = subscriptionEndDate ?: return false
        return try {
            val endDate = java.time.Instant.parse(endDateStr)
            endDate.isAfter(java.time.Instant.now())
        } catch (e: Exception) {
            false
        }
    }
    return false
}

fun UserProfile.getDaysLeft(): Long? {
    val endDateStr = subscriptionEndDate ?: return null
    return try {
        val endDate = java.time.Instant.parse(endDateStr)
        val now = java.time.Instant.now()
        val days = java.time.Duration.between(now, endDate).toDays()
        if (days >= 0) days else 0
    } catch (e: Exception) {
        null
    }
}

fun UserProfile.getEffectivePlanTier(): String {
    // ETERNO o Admin -> controlatodo
    if (planType == "ETERNO" || isAdmin == true) {
        return "controlatodo"
    }

    val tier = (subscriptionTier ?: planTier)?.lowercase()?.trim()
    if (tier == "controlatodo" || tier == "pro" || tier == "basic") {
        if (tier != "basic" && !isPremiumActive()) {
            return "basic"
        }
        return tier
    }

    // Si está en período de prueba activo -> otorga "pro"
    if (isTrialActive()) {
        return "pro"
    }

    if (isPremiumActive()) {
        return "controlatodo"
    }

    return "basic"
}

fun UserProfile.getPlanDisplayName(): String {
    return when (getEffectivePlanTier()) {
        "controlatodo" -> "ControlaTodo 🚀"
        "pro" -> "Pro ⚡"
        else -> "Básico 🟢"
    }
}

fun UserProfile.getPlanBadgeText(partnerIsPremium: Boolean = false): String {
    if (planType == "ETERNO" || isAdmin == true) {
        return "ControlaTodo (Plan Eterno) 👑"
    }
    if (partnerIsPremium) {
        return "ControlaTodo (Pareja) 🚀"
    }

    val tier = getEffectivePlanTier()
    val days = getDaysLeft()

    if (isTrialActive()) {
        val daysStr = if (days != null && days > 0) "$days días" else "14 días"
        return "Pro ($daysStr de prueba) ⚡"
    }

    return when (tier) {
        "controlatodo" -> {
            val daysStr = if (days != null) " ($days días restantes)" else ""
            "ControlaTodo$daysStr 💎"
        }
        "pro" -> {
            val daysStr = if (days != null) " ($days días restantes)" else ""
            "Pro$daysStr ⚡"
        }
        else -> "Básico (Plan Gratuito) ⚪"
    }
}

fun UserProfile.isPremiumActive(): Boolean {
    // ETERNO: Admins y sus parejas activas — acceso ilimitado sin fecha de expiración
    if (planType == "ETERNO" || isAdmin == true) return true
    // Prueba14, Prueba30 y Premium: verificar que is_premium sea true y la fecha no haya expirado
    if (planType == "Prueba14" || planType == "Prueba30" || planType == "Premium") {
        if (isPremium != true) return false
        val endDateStr = subscriptionEndDate ?: return true // Sin fecha = ilimitado (plan de pago vitalicio)
        return try {
            val endDate = java.time.Instant.parse(endDateStr)
            endDate.isAfter(java.time.Instant.now())
        } catch (e: Exception) {
            true
        }
    }
    // Free u otro valor: sin acceso premium
    return false
}

fun UserProfile.getSubscriptionSourceDisplayName(): String {
    if (isAdmin == true || planType == "ETERNO") return "Admin / Eterno 👑"
    return when (subscriptionSource?.lowercase()?.trim()) {
        "mercadopago" -> "Mercado Pago 🟢"
        "lemon_squeezy" -> "Lemon Squeezy 🍋"
        "admin_manual" -> "Asignado Manual 🛡️"
        "partner_shared" -> "Cuenta Compartida 👥"
        "trial" -> "Prueba Gratuita ⏳"
        "free" -> "Gratuito ⚪"
        else -> when {
            isTrialActive() -> "Prueba Gratuita ⏳"
            isPremiumActive() -> "Suscripción Activa 💎"
            else -> "Gratuito ⚪"
        }
    }
}

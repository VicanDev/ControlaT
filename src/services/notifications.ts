// =====================================================
// CONTROLAT - NOTIFICATION SERVICE
// Sistema de notificaciones para eventos de cuenta mancomunada
// =====================================================

import toast from 'react-hot-toast'

export type NotificationType =
    | 'invitation_received'
    | 'invitation_accepted'
    | 'member_added'
    | 'member_removed'
    | 'transaction_added'
    | 'transaction_commented'
    | 'balance_changed'
    | 'debt_reminder'

export interface NotificationData {
    type: NotificationType
    title: string
    message: string
    data?: any
}

export const notificationService = {
    /**
     * Mostrar notificación toast
     */
    show(notification: NotificationData) {
        const { type, message } = notification

        const icon = {
            'invitation_received': '📧',
            'invitation_accepted': '✅',
            'member_added': '👥',
            'member_removed': '⚠️',
            'transaction_added': '💸',
            'transaction_commented': '💬',
            'balance_changed': '💰',
            'debt_reminder': '🔔'
        }[type] || '📢'

        toast(message, {
            icon: icon,
            duration: 4000,
        })
    },

    /**
     * Notificación de invitación recibida
     */
    invitationReceived(senderName: string, role: string) {
        toast(`${senderName} te invitó como ${role} a su cuenta mancomunada`, {
            icon: '📧',
            duration: 5000,
        })
    },

    /**
     * Notificación de invitación aceptada
     */
    invitationAccepted(memberName: string) {
        toast.success(`${memberName} aceptó tu invitación`)
    },

    /**
     * Notificación de nuevo miembro
     */
    memberAdded(memberName: string, role: string) {
        toast(`${memberName} se unió como ${role}`, {
            icon: '👥',
            duration: 4000,
        })
    },

    /**
     * Notificación de miembro eliminado
     */
    memberRemoved(memberName: string) {
        toast(`${memberName} fue eliminado de la cuenta`, {
            icon: '⚠️',
            duration: 4000,
        })
    },

    /**
     * Notificación de nuevo gasto
     */
    transactionAdded(memberName: string, amount: number, description: string) {
        toast(`${memberName} agregó: ${description} (S/. ${amount.toFixed(2)})`, {
            icon: '💸',
            duration: 3000,
        })
    },

    /**
     * Notificación de comentario
     */
    transactionCommented(memberName: string, transactionDesc: string) {
        toast(`${memberName} comentó en: ${transactionDesc}`, {
            icon: '💬',
            duration: 3000,
        })
    },

    /**
     * Notificación de cambio en balance
     */
    balanceChanged(amount: number, owesOrOwed: 'owes' | 'owed') {
        const balanceMessage = owesOrOwed === 'owes'
            ? `Ahora debes S/. ${Math.abs(amount).toFixed(2)}`
            : `Te deben S/. ${Math.abs(amount).toFixed(2)}`

        toast(balanceMessage, {
            icon: '💰',
            duration: 4000,
        })
    },

    /**
     * Recordatorio de deuda
     */
    debtReminder(memberName: string, amount: number) {
        toast(`Debes S/. ${amount.toFixed(2)} a ${memberName}`, {
            icon: '🔔',
            duration: 6000,
        })
    },

    /**
     * Preparar datos para email notification
     * (Para implementar con Resend/SendGrid)
     */
    prepareEmailNotification(notification: NotificationData, recipientEmail: string) {
        const appUrl = import.meta.env.VITE_APP_URL || 'http://localhost:5173'

        return {
            to: recipientEmail,
            subject: notification.title,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #4F46E5;">${notification.title}</h2>
                    <p style="font-size: 16px; color: #374151;">${notification.message}</p>
                    <hr style="margin: 20px 0; border: none; border-top: 1px solid #E5E7EB;">
                    <p style="font-size: 14px; color: #6B7280;">
                        Esta es una notificación automática de ControlAt.
                    </p>
                    <a href="${appUrl}/joint-account" 
                       style="display: inline-block; padding: 12px 24px; background: #4F46E5; color: white; text-decoration: none; border-radius: 6px; margin-top: 16px;">
                        Ver en ControlAt
                    </a>
                </div>
            `,
            text: `${notification.title}\n\n${notification.message}\n\nVer en: ${appUrl}/joint-account`
        }
    }
}

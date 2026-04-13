import { EventEmitter } from 'events';

class NotificationService extends EventEmitter {}

export const notificationService = new NotificationService();

// ── Listeners ──────────────────────────────────────────────────────────────

notificationService.on('user:registered', ({ email, verificationCode }) => {
  console.log(`📧 [user:registered] Nuevo usuario: ${email} | código: ${verificationCode}`);
});

notificationService.on('user:verified', ({ email }) => {
  console.log(`✅ [user:verified] Email verificado: ${email}`);
});

notificationService.on('user:invited', ({ email, invitedBy }) => {
  console.log(`📨 [user:invited] Usuario invitado: ${email} por ${invitedBy}`);
});

notificationService.on('user:deleted', ({ email, soft }) => {
  console.log(`🗑️  [user:deleted] Usuario eliminado: ${email} | soft: ${soft}`);
});

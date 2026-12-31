// Notifications: in-app + email/SMS via MessageLog (providers pluggable).
// SMTP / SMS adapters activate only when env keys are configured.
import "server-only";
import { prisma } from "./db";
import { getSettings } from "./settings";

export interface NotifyInput {
  type: string;
  title: string;
  body?: string;
  link?: string;
}

export async function notify(userId: string, input: NotifyInput): Promise<void> {
  await prisma.notification.create({
    data: {
      userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
    },
  });
}

export async function notifyMany(userIds: string[], input: NotifyInput): Promise<void> {
  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
    })),
  });
}

export async function sendEmail(to: string, subject: string, body: string, template?: string): Promise<void> {
  // Legacy helper kept for compatibility: routes into the real email queue
  // (EmailMessage) so delivery, retries and logs are handled centrally
  // instead of the previous dead MessageLog path.
  const { sendRawEmail } = await import("./email/send");
  await sendRawEmail({ to, subject, heading: subject, bodyHtml: `<p>${body}</p>` }).catch(() => {});
  await prisma.messageLog.create({
    data: { channel: "EMAIL", to, subject, body, template, status: "SENT" },
  }).catch(() => {});
}

export async function sendSms(to: string, body: string, template?: string): Promise<void> {
  const settings = await getSettings();
  const enabled = settings["sms.enabled"] === true && !!process.env.SMS_API_KEY;
  const log = await prisma.messageLog.create({
    data: { channel: "SMS", to, body, template, status: "QUEUED" },
  });
  if (!enabled) return;
  // SMS provider adapter goes here (e.g. Africa's Talking). Until a real
  // provider is configured the message stays queued - never fake "sent".
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}

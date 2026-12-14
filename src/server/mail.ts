import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { serverEnv } from "@/config/env";
import { smtpOptions } from "@/lib/smtp";

const globalForMail = globalThis as unknown as { __omnisuiteMail?: Transporter };

function transport(): Transporter {
  globalForMail.__omnisuiteMail ??= nodemailer.createTransport(smtpOptions(serverEnv()));
  return globalForMail.__omnisuiteMail;
}

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Where replies go (the business's own address). */
  replyTo?: string;
  /** Sender name shown to the recipient (the address stays MAIL_FROM's). */
  fromName?: string;
};

/** MAIL_FROM with another display name: "Harbour Studio <no-reply@app>". */
function fromWithName(mailFrom: string, name: string | undefined) {
  if (!name) return mailFrom;
  const address = /<([^>]+)>/.exec(mailFrom)?.[1] ?? mailFrom.trim();
  return { name: name.replace(/[\r\n<>"]/g, "").slice(0, 80), address };
}

/**
 * Sends an email now. Failures are logged, never thrown: mail must not break the
 * action that triggered it (links are always shown in the app as well). Inside a
 * transaction use `queueMail` (src/server/shared.ts) instead, so mail only goes out
 * after the commit and survives a restart. `messageId` lets a retried send reuse
 * the same Message-ID, so mail servers can drop the duplicate.
 */
export async function sendMail(message: MailMessage & { messageId?: string }): Promise<boolean> {
  try {
    const { fromName, replyTo, ...rest } = message;
    await transport().sendMail({
      ...rest,
      from: fromWithName(serverEnv().MAIL_FROM, fromName),
      ...(replyTo ? { replyTo } : {}),
    });
    return true;
  } catch (error) {
    console.error("[mail] send failed", error);
    return false;
  }
}

/** Absolute app URL for links in emails. */
export function appUrl(path: string): string {
  return `${serverEnv().APP_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

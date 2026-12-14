/**
 * Nodemailer options from SMTP_URL plus optional SMTP_USER / SMTP_PASSWORD.
 * Separate credentials win over any in the URL, so a key can be pasted into its own
 * field instead of being spliced (and URL-encoded) into the connection string.
 */
export type SmtpSettings = { SMTP_URL: string; SMTP_USER: string; SMTP_PASSWORD: string };

export function smtpOptions(
  env: SmtpSettings,
): string | { url: string; auth: { user: string; pass: string } } {
  const user = env.SMTP_USER.trim();
  const pass = env.SMTP_PASSWORD.trim();
  if (!user && !pass) return env.SMTP_URL;
  const url = new URL(env.SMTP_URL);
  url.username = "";
  url.password = "";
  return { url: url.toString(), auth: { user, pass } };
}

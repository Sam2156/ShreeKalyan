import nodemailer from 'nodemailer';
import { env, isProd } from '../config/env.js';

const transporter = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

export const mailConfigured = !!transporter;

// Returns true only when an email was really handed to the mail server.
export async function sendMail({ to, subject, text }) {
  if (!transporter) {
    if (!isProd) console.log(`\n[DEV MAIL] to=${to}\n${subject}\n${text}\n`);
    return false;
  }
  try {
    await transporter.sendMail({ from: env.MAIL_FROM, to, subject, text });
    return true;
  } catch (err) {
    console.error('Mail failed:', err.message);
    return false;
  }
}

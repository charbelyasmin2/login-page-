import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

// Email is "configured" only when SMTP credentials are present in .env.
// If not, we fall back to printing the link in the console (dev mode).
const configured = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter = null;
if (configured) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 465,
    secure: Number(process.env.SMTP_PORT) !== 587, // 465 = SSL, 587 = STARTTLS
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export const mailConfigured = configured;

// Sends an email if SMTP is set up. Always returns (never throws) so the
// signup/reset request still succeeds even if the email provider hiccups.
export async function sendMail({ to, subject, html, text }) {
  if (!configured) {
    console.log(`✉️  (email not configured) would send "${subject}" to ${to}`);
    return { sent: false };
  }
  try {
    const from = process.env.MAIL_FROM || `Login App <${process.env.SMTP_USER}>`;
    await transporter.sendMail({ from, to, subject, html, text });
    console.log(`✉️  Sent "${subject}" to ${to}`);
    return { sent: true };
  } catch (err) {
    console.error("✉️  Failed to send email:", err.message);
    return { sent: false, error: err.message };
  }
}

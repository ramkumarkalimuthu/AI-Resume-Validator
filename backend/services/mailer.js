import nodemailer from "nodemailer";

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || process.env.EMAIL_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER || process.env.RESEND_USER,
      pass: process.env.SMTP_PASS || process.env.RESEND_PASSWORD
    },
  });
  return transporter;
}

export async function sendSecurityEmail({ to, subject, text, html }) {
  const mailer = getTransporter();
  if (!mailer) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}`);
      return;
    }
    throw new Error("Email delivery is not configured.");
  }
  await mailer.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_MAIL || process.env.SMTP_USER || process.env.RESEND_USER,
    to, subject, text, html
  });
}

import nodemailer from "nodemailer";

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 587);
  const user = process.env.SMTP_USER || process.env.RESEND_USER;
  const pass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD || process.env.RESEND_PASSWORD;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || process.env.EMAIL_HOST ||
      (process.env.RESEND_USER || process.env.RESEND_PASSWORD ? "smtp.resend.com" : "smtp.gmail.com"),
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return transporter;
}

export async function sendSecurityEmail({ to, subject, text, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    const from = process.env.MAIL_FROM || process.env.SMTP_MAIL;
    if (!from) throw new Error("MAIL_FROM must be set to a verified Resend sender.");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ from, to: [to], subject, text, html })
    });
    if (!response.ok) {
      const details = (await response.text()).slice(0, 500);
      throw new Error(`Resend email request failed (${response.status}): ${details}`);
    }
    return;
  }

  const user = process.env.SMTP_USER || process.env.RESEND_USER;
  const pass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD || process.env.RESEND_PASSWORD;
  if (!user || !pass) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}`);
      return;
    }
    throw new Error("Email delivery is not configured. Set RESEND_API_KEY and MAIL_FROM.");
  }

  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_MAIL || process.env.SMTP_USER || process.env.RESEND_USER,
    to, subject, text, html
  });
}

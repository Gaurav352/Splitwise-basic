import nodemailer from "nodemailer";

let cachedTransporter = null;

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const port = Number(process.env.SMTP_PORT || 587);
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
  return cachedTransporter;
}

export async function sendGroupInviteEmail({
  toEmail,
  groupName,
  inviterName,
  token,
  expiresAt
}) {
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const inviteLink = `${clientUrl}/invites?token=${token}`;
  const expiryText = new Date(expiresAt).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });

  if (process.env.NODE_ENV === "test") {
    return { sent: true, previewLink: inviteLink, simulated: true };
  }

  if (!isSmtpConfigured()) {
    console.log(
      `[SMTP not configured] Invite for ${toEmail} to "${groupName}": ${inviteLink}`
    );
    return { sent: false, previewLink: inviteLink, simulated: true };
  }

  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  await transporter.sendMail({
    from,
    to: toEmail,
    subject: `${inviterName} invited you to join "${groupName}" on SplitWise`,
    text: `${inviterName} has invited you to join the expense-sharing group "${groupName}".\n\nOpen this link to view and respond:\n${inviteLink}\n\nThis invitation expires on ${expiryText} (in 2 days).`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 20px;">You are invited to ${groupName}</h2>
        <p style="margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.6;">
          <strong>${inviterName}</strong> invited you to join the expense-sharing room <strong>${groupName}</strong> on SplitWise.
        </p>
        <a href="${inviteLink}" style="display: inline-block; padding: 10px 18px; background: #16a34a; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: 600;">
          View Invitation
        </a>
        <p style="margin: 20px 0 0; color: #64748b; font-size: 12px;">
          This invitation will expire on ${expiryText} (2 days from now) and be automatically removed.
        </p>
      </div>
    `
  });

  return { sent: true, previewLink: inviteLink, simulated: false };
}

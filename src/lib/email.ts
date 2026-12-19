import nodemailer from 'nodemailer';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

type ParsedSender = {
  name?: string;
  email: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function parseSender(raw: string): ParsedSender {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim().replace(/^["']|["']$/g, ''),
      email: match[2].trim(),
    };
  }
  return { email: trimmed };
}

function getProvider(): 'smtp' | 'brevo' | 'console' {
  const value = (process.env.EMAIL_PROVIDER ?? 'console').trim().toLowerCase();
  if (value === 'smtp' || value === 'brevo') return value;
  return 'console';
}

export function getBaseUrl(req?: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  if (req) {
    const proto = req.headers.get('x-forwarded-proto') ?? 'http';
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
    if (host) {
      return `${proto}://${host}`.replace(/\/+$/, '');
    }
    try {
      return new URL(req.url).origin.replace(/\/+$/, '');
    } catch {
      // fall through
    }
  }
  if (process.env.RAILWAY_PUBLIC_DOMAIN?.trim()) {
    return `https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim().replace(/\/+$/, '')}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/+$/, '')}`;
  }
  return 'http://localhost:3000';
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4efe6;font-family:Roboto,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#122620;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background-color:#fffdf8;border-radius:8px;border:1px solid #e6dcc8;overflow:hidden;">
          <tr>
            <td style="background-color:#1b4332;padding:20px 24px;text-align:center;">
              <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#e9c46a;font-weight:700;">Secret Santa</div>
              <h1 style="margin:6px 0 0;font-size:20px;color:#fffdf8;font-weight:700;">${escapeHtml(title)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;line-height:1.55;font-size:15px;color:#1e352e;">
              ${bodyHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const provider = getProvider();

  if (provider === 'console') {
    const border = '='.repeat(60);
    console.log(
      `\n${border}\n[EMAIL -> CONSOLE]\nTo: ${message.to}\nSubject: ${message.subject}\n${'-'.repeat(60)}\n${message.text}\n${border}\n`
    );
    return;
  }

  if (provider === 'smtp') {
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT ?? '465');
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE.toLowerCase() === 'true'
        : port === 465;
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const from = process.env.EMAIL_FROM?.trim() || user;

    if (!user || !pass || !from) {
      throw new Error('SMTP email provider requires SMTP_USER, SMTP_PASS, and EMAIL_FROM.');
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return;
  }

  if (provider === 'brevo') {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    const fromRaw = process.env.EMAIL_FROM?.trim();
    if (!apiKey || !fromRaw) {
      throw new Error('Brevo email provider requires BREVO_API_KEY and EMAIL_FROM.');
    }

    const sender = parseSender(fromRaw);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        htmlContent: message.html,
      }),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => '');
      throw new Error(`Brevo API error (${res.status}): ${errorText}`);
    }
  }
}

export async function sendOtpEmail(params: {
  to: string;
  name: string;
  roomTitle: string;
  code: string;
}): Promise<void> {
  const subject = `Verification code: ${params.roomTitle}`;
  const text = [
    `Hi ${params.name},`,
    '',
    `Code for "${params.roomTitle}": ${params.code}`,
    '',
    'Expires in 10 minutes.',
  ].join('\n');

  const html = wrapEmailLayout(
    params.roomTitle,
    `<p style="margin:0 0 12px;">Hi <strong>${escapeHtml(params.name)}</strong>,</p>
     <p style="margin:0 0 16px;">Your verification code:</p>
     <div style="text-align:center;margin:16px 0;">
       <span style="display:inline-block;padding:12px 24px;border-radius:6px;background-color:#f4efe6;border:1px solid #c83e3b;font-size:28px;font-weight:700;letter-spacing:0.2em;color:#c83e3b;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">
         ${escapeHtml(params.code)}
       </span>
     </div>
     <p style="margin:16px 0 0;font-size:13px;color:#5c6e67;">Expires in 10 minutes.</p>`
  );

  await sendEmail({ to: params.to, subject, text, html });
}

export async function sendRevealEmail(params: {
  to: string;
  giverName: string;
  roomTitle: string;
  budget: string;
  eventDate: string;
  revealUrl: string;
}): Promise<void> {
  const subject = `Your Secret Santa match — ${params.roomTitle}`;
  const metaLines: string[] = [];
  if (params.budget) metaLines.push(`Budget: ${params.budget}`);
  if (params.eventDate) metaLines.push(`Date: ${params.eventDate}`);

  const text = [
    `Hi ${params.giverName},`,
    '',
    `The draw for "${params.roomTitle}" is done.`,
    ...metaLines,
    '',
    'Open your link:',
    params.revealUrl,
  ].join('\n');

  const metaHtml =
    metaLines.length > 0
      ? `<div style="margin:14px 0;padding:12px 14px;border-radius:6px;background-color:#f4efe6;font-size:14px;">
          ${params.budget ? `<div><strong>Budget:</strong> ${escapeHtml(params.budget)}</div>` : ''}
          ${params.eventDate ? `<div><strong>Date:</strong> ${escapeHtml(params.eventDate)}</div>` : ''}
         </div>`
      : '';

  const html = wrapEmailLayout(
    params.roomTitle,
    `<p style="margin:0 0 12px;">Hi <strong>${escapeHtml(params.giverName)}</strong>,</p>
     <p style="margin:0 0 12px;">The draw is done. Open the link below to see who you got.</p>
     ${metaHtml}
     <div style="text-align:center;margin:22px 0;">
       <a href="${escapeHtml(params.revealUrl)}" style="display:inline-block;padding:12px 24px;border-radius:6px;background-color:#c83e3b;color:#fffdf8;text-decoration:none;font-weight:700;font-size:15px;">
         Open Gift
       </a>
     </div>
     <p style="margin:14px 0 0;font-size:12px;color:#5c6e67;word-break:break-all;">
       <a href="${escapeHtml(params.revealUrl)}" style="color:#1b4332;">${escapeHtml(params.revealUrl)}</a>
     </p>`
  );

  await sendEmail({ to: params.to, subject, text, html });
}

export async function sendOrganizerWelcomeEmail(params: {
  to: string;
  roomTitle: string;
  joinUrl: string;
  adminUrl: string;
  drawAtDisplay: string;
}): Promise<void> {
  const subject = `Organizer link — ${params.roomTitle}`;
  const text = [
    `${params.roomTitle}`,
    `Draw: ${params.drawAtDisplay}`,
    '',
    `Invite link:`,
    params.joinUrl,
    '',
    `Organizer link (keep private):`,
    params.adminUrl,
  ].join('\n');

  const html = wrapEmailLayout(
    params.roomTitle,
    `<p style="margin:0 0 14px;">Draw: <strong>${escapeHtml(params.drawAtDisplay)}</strong></p>
     <div style="margin:14px 0;padding:12px 14px;border-radius:6px;background-color:#f4efe6;">
       <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1b4332;margin-bottom:4px;">Invite link</div>
       <a href="${escapeHtml(params.joinUrl)}" style="color:#1b4332;font-weight:600;word-break:break-all;">${escapeHtml(params.joinUrl)}</a>
     </div>
     <div style="margin:14px 0;padding:12px 14px;border-radius:6px;background-color:#fdf2f1;border:1px solid #f0cbc9;">
       <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#c83e3b;margin-bottom:4px;">Organizer link (keep private)</div>
       <a href="${escapeHtml(params.adminUrl)}" style="color:#c83e3b;font-weight:600;word-break:break-all;">${escapeHtml(params.adminUrl)}</a>
     </div>`
  );

  await sendEmail({ to: params.to, subject, text, html });
}

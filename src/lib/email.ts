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
<body style="margin:0;padding:0;background-color:#f4efe6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#122620;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#fffdf8;border-radius:20px;border:1px solid #e6dcc8;overflow:hidden;box-shadow:0 8px 30px rgba(18,38,32,0.08);">
          <tr>
            <td style="background-color:#1b4332;padding:24px 28px;text-align:center;">
              <div style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#e9c46a;font-weight:700;">Secret Santa</div>
              <h1 style="margin:6px 0 0;font-size:22px;color:#fffdf8;font-weight:700;">${escapeHtml(title)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;line-height:1.6;font-size:15px;color:#1e352e;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;border-top:1px solid #efe7d8;font-size:12px;color:#6c7d76;text-align:center;">
              Sent by your friendly Secret Santa exchange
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
  const subject = `Your Secret Santa code for ${params.roomTitle}`;
  const text = [
    `Hi ${params.name},`,
    '',
    `Your 6-digit verification code to join "${params.roomTitle}" is:`,
    '',
    `    ${params.code}`,
    '',
    'This code expires in 10 minutes. If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const html = wrapEmailLayout(
    params.roomTitle,
    `<p style="margin:0 0 12px;">Hi <strong>${escapeHtml(params.name)}</strong>,</p>
     <p style="margin:0 0 18px;">Enter this 6-digit code to confirm your email and lock in your spot for Secret Santa:</p>
     <div style="text-align:center;margin:20px 0;">
       <span style="display:inline-block;padding:14px 28px;border-radius:14px;background-color:#f4efe6;border:2px dashed #c83e3b;font-size:30px;font-weight:800;letter-spacing:0.22em;color:#c83e3b;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">
         ${escapeHtml(params.code)}
       </span>
     </div>
     <p style="margin:18px 0 0;font-size:13px;color:#5c6e67;">This code expires in 10 minutes. If you didn&rsquo;t request this, you can ignore this email.</p>`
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
  const subject = `Your Secret Santa match is ready — ${params.roomTitle}`;
  const metaLines: string[] = [];
  if (params.budget) metaLines.push(`Budget: ${params.budget}`);
  if (params.eventDate) metaLines.push(`Exchange Date: ${params.eventDate}`);

  const text = [
    `Hi ${params.giverName},`,
    '',
    `The draw for "${params.roomTitle}" is complete!`,
    ...metaLines,
    '',
    'Tap your private link below to unwrap your Secret Santa match (do not share this link!):',
    params.revealUrl,
    '',
    'We left your match out of this email so notifications stay spoiler-free.',
  ].join('\n');

  const metaHtml =
    metaLines.length > 0
      ? `<div style="margin:16px 0;padding:12px 16px;border-radius:12px;background-color:#f4efe6;font-size:14px;">
          ${params.budget ? `<div><strong>Budget:</strong> ${escapeHtml(params.budget)}</div>` : ''}
          ${params.eventDate ? `<div><strong>Exchange Date:</strong> ${escapeHtml(params.eventDate)}</div>` : ''}
         </div>`
      : '';

  const html = wrapEmailLayout(
    params.roomTitle,
    `<p style="margin:0 0 12px;">Hi <strong>${escapeHtml(params.giverName)}</strong>,</p>
     <p style="margin:0 0 14px;">The hat has been shaken and your Secret Santa match is locked in! We kept their name out of this email so your phone notifications stay spoiler-free.</p>
     ${metaHtml}
     <div style="text-align:center;margin:24px 0;">
       <a href="${escapeHtml(params.revealUrl)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background-color:#c83e3b;color:#fffdf8;text-decoration:none;font-weight:700;font-size:15px;">
         Unwrap My Secret Santa
       </a>
     </div>
     <p style="margin:16px 0 0;font-size:12px;color:#5c6e67;word-break:break-all;">
       Keep this link private! If the button doesn&rsquo;t work, copy this URL:<br/>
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
  const subject = `Organizer links for "${params.roomTitle}"`;
  const text = [
    `Your Secret Santa room "${params.roomTitle}" is ready!`,
    '',
    `Scheduled Draw: ${params.drawAtDisplay}`,
    '',
    `Share this JOIN link with your friends:`,
    params.joinUrl,
    '',
    `Keep this ORGANIZER link private (it lets you manage the room and trigger the draw without spoiling your own match):`,
    params.adminUrl,
  ].join('\n');

  const html = wrapEmailLayout(
    params.roomTitle,
    `<p style="margin:0 0 14px;">Your Secret Santa room is live! Scheduled draw: <strong>${escapeHtml(params.drawAtDisplay)}</strong>.</p>
     <div style="margin:16px 0;padding:14px 16px;border-radius:12px;background-color:#f4efe6;">
       <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#1b4332;margin-bottom:4px;">Share with friends</div>
       <a href="${escapeHtml(params.joinUrl)}" style="color:#1b4332;font-weight:600;word-break:break-all;">${escapeHtml(params.joinUrl)}</a>
     </div>
     <div style="margin:16px 0;padding:14px 16px;border-radius:12px;background-color:#fdf2f1;border:1px solid #f0cbc9;">
       <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#c83e3b;margin-bottom:4px;">Private organizer link (do not share)</div>
       <a href="${escapeHtml(params.adminUrl)}" style="color:#c83e3b;font-weight:600;word-break:break-all;">${escapeHtml(params.adminUrl)}</a>
     </div>`
  );

  await sendEmail({ to: params.to, subject, text, html });
}

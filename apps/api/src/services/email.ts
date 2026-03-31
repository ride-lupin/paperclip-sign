import nodemailer from 'nodemailer';

interface SignRequestEmailOptions {
  to: string;
  signerName: string | null;
  senderName: string;
  contractTitle: string;
  signingLink: string;
  expiresAt: Date;
}

interface CompletionEmailOptions {
  to: string;
  recipientName: string | null;
  contractTitle: string;
  pdfBuffer: Buffer;
}

interface DeclineEmailOptions {
  to: string;
  signerEmail: string;
  contractTitle: string;
  reason?: string;
}

function getSmtpTransport() {
  return nodemailer.createTransport({
    host: process.env['SMTP_HOST'] ?? 'localhost',
    port: parseInt(process.env['SMTP_PORT'] ?? '1025', 10),
    secure: false,
    ignoreTLS: true,
  });
}

async function getResendTransport() {
  const { Resend } = await import('resend');
  return new Resend(process.env['RESEND_API_KEY']);
}

const from = process.env['EMAIL_FROM'] ?? 'noreply@contract-app.local';
const provider = process.env['EMAIL_PROVIDER'] ?? 'smtp';

// HTML-escape user-supplied strings before embedding in HTML email templates
const h = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function sendSignRequest(opts: SignRequestEmailOptions): Promise<void> {
  const subject = `[계약 서명 요청] ${opts.contractTitle}`;
  const html = `
    <h2>계약 서명 요청</h2>
    <p><strong>${h(opts.senderName)}</strong>님이 계약서 서명을 요청했습니다.</p>
    <p>계약서: <strong>${h(opts.contractTitle)}</strong></p>
    <p>
      <a href="${h(opts.signingLink)}" style="
        display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;
        text-decoration:none;border-radius:6px;font-weight:bold;
      ">서명하기</a>
    </p>
    <p style="color:#6b7280;font-size:0.875rem;">
      만료일: ${opts.expiresAt.toLocaleDateString('ko-KR')}
    </p>
  `;

  if (provider === 'resend') {
    const resend = await getResendTransport();
    await resend.emails.send({ from, to: opts.to, subject, html });
  } else {
    const transport = getSmtpTransport();
    await transport.sendMail({ from, to: opts.to, subject, html });
  }
}

export async function sendCompletion(opts: CompletionEmailOptions): Promise<void> {
  const subject = `[서명 완료] ${opts.contractTitle}`;
  const html = `
    <h2>계약 서명이 완료되었습니다</h2>
    <p>모든 서명자가 서명을 완료했습니다.</p>
    <p>계약서 사본이 첨부파일로 포함되어 있습니다.</p>
  `;
  const attachments = [
    {
      filename: 'contract.pdf',
      content: opts.pdfBuffer,
      contentType: 'application/pdf',
    },
  ];

  if (provider === 'resend') {
    const resend = await getResendTransport();
    await resend.emails.send({
      from,
      to: opts.to,
      subject,
      html,
      attachments: [
        {
          filename: 'contract.pdf',
          content: opts.pdfBuffer.toString('base64'),
        },
      ],
    });
  } else {
    const transport = getSmtpTransport();
    await transport.sendMail({ from, to: opts.to, subject, html, attachments });
  }
}

export async function sendDeclineNotification(opts: DeclineEmailOptions): Promise<void> {
  const subject = `[서명 거절] ${opts.contractTitle}`;
  const html = `
    <h2>서명이 거절되었습니다</h2>
    <p><strong>${h(opts.signerEmail)}</strong>님이 서명을 거절했습니다.</p>
    ${opts.reason ? `<p>사유: ${h(opts.reason)}</p>` : ''}
  `;

  if (provider === 'resend') {
    const resend = await getResendTransport();
    await resend.emails.send({ from, to: opts.to, subject, html });
  } else {
    const transport = getSmtpTransport();
    await transport.sendMail({ from, to: opts.to, subject, html });
  }
}

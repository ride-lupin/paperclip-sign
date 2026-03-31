import puppeteer from 'puppeteer';
import sanitizeHtml from 'sanitize-html';

// HTML-escape plain-text values before inserting into HTML
const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface SignatureInfo {
  signatureData: string; // base64 PNG or typed name
  signatureType: 'drawn' | 'typed';
  label: string | null;
}

interface GeneratePdfOptions {
  contractTitle: string;
  contractContent: string; // HTML from TipTap
  signatures: SignatureInfo[];
  senderName: string;
  signerNames: (string | null)[];
}

export async function generateContractPdf(opts: GeneratePdfOptions): Promise<Buffer> {
  // Sanitize HTML contract content (from TipTap rich text editor) to prevent server-side XSS → RCE via Puppeteer
  const safeContent = sanitizeHtml(opts.contractContent, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'h3']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'width', 'height'],
      '*': ['style'],
    },
    allowedSchemes: ['data', 'http', 'https'],
  });

  const signaturesHtml = opts.signatures
    .map((sig) => {
      if (sig.signatureType === 'drawn') {
        return `
          <div class="signature-block">
            <p class="sig-label">${esc(sig.label ?? '서명')}</p>
            <img src="${esc(sig.signatureData)}" alt="서명" class="sig-img" />
          </div>
        `;
      }
      return `
        <div class="signature-block">
          <p class="sig-label">${esc(sig.label ?? '서명')}</p>
          <p class="sig-typed">${esc(sig.signatureData)}</p>
        </div>
      `;
    })
    .join('');

  const html = `
    <!DOCTYPE html>
    <html lang="ko">
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: 'Noto Sans KR', sans-serif; margin: 40px; color: #1f2937; }
        h1 { font-size: 1.5rem; border-bottom: 2px solid #e5e7eb; padding-bottom: 0.5rem; }
        .meta { color: #6b7280; font-size: 0.875rem; margin-bottom: 2rem; }
        .content { line-height: 1.7; }
        .signatures-section { margin-top: 3rem; border-top: 1px solid #e5e7eb; padding-top: 2rem; }
        .signature-block { margin-bottom: 1.5rem; }
        .sig-label { font-weight: bold; margin-bottom: 0.25rem; }
        .sig-img { max-width: 300px; border: 1px solid #d1d5db; border-radius: 4px; }
        .sig-typed { font-family: cursive; font-size: 1.5rem; color: #1d4ed8; }
      </style>
    </head>
    <body>
      <h1>${esc(opts.contractTitle)}</h1>
      <div class="meta">발신자: ${esc(opts.senderName)}</div>
      <div class="content">${safeContent}</div>
      ${
        opts.signatures.length > 0
          ? `
        <div class="signatures-section">
          <h2>서명</h2>
          ${signaturesHtml}
        </div>
      `
          : ''
      }
    </body>
    </html>
  `;

  const executablePath = process.env['PUPPETEER_EXECUTABLE_PATH'] || undefined;
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
    return Buffer.from(pdfBuffer);
  } finally {
    await browser.close();
  }
}

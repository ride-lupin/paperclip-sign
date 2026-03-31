import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  signingTokens,
  signers,
  contracts,
  signatures,
} from '../db/schema.js';
import { SubmitSignatureInputSchema } from '@contract-signing/shared';
import { sendCompletion, sendDeclineNotification } from '../services/email.js';
import { generateContractPdf } from '../services/pdf.js';

export const signingRouter = new Hono();

type TokenRow = Awaited<ReturnType<typeof fetchToken>>;

async function fetchToken(token: string) {
  return db.query.signingTokens.findFirst({
    where: eq(signingTokens.token, token),
    with: {
      signer: {
        with: {
          contract: {
            with: {
              contractFields: {
                orderBy: (t, { asc }) => [asc(t.sortOrder)],
              },
              sender: true,
            },
          },
        },
      },
    },
  });
}

// GET /api/sign/:token
signingRouter.get('/:token', async (c) => {
  const token = c.req.param('token');
  const tokenRow = await fetchToken(token);

  if (!tokenRow) return c.json({ error: 'Token not found' }, 404);
  if (tokenRow.expiresAt < new Date() || tokenRow.usedAt) {
    return c.json({ error: 'Token expired or already used' }, 410);
  }

  const { signer } = tokenRow;
  const { contract } = signer;

  return c.json({
    contract: {
      id: contract.id,
      title: contract.title,
      content: contract.content,
      fields: contract.contractFields.map((f) => ({
        id: f.id,
        contractId: f.contractId,
        signerIndex: f.signerIndex,
        fieldType: f.fieldType,
        label: f.label ?? undefined,
        required: f.required,
        sortOrder: f.sortOrder,
      })),
      senderName: contract.sender.name,
    },
    signer: {
      id: signer.id,
      email: signer.email,
      name: signer.name ?? undefined,
      status: signer.status,
    },
  });
});

// POST /api/sign/:token/view
signingRouter.post('/:token/view', async (c) => {
  const token = c.req.param('token');
  const tokenRow = await fetchToken(token);

  if (!tokenRow) return c.json({ error: 'Token not found' }, 404);
  if (tokenRow.expiresAt < new Date() || tokenRow.usedAt) {
    return c.json({ error: 'Token expired or already used' }, 410);
  }

  const { signer } = tokenRow;
  if (signer.status === 'pending') {
    await db
      .update(signers)
      .set({ status: 'viewed', updatedAt: new Date() })
      .where(eq(signers.id, signer.id));
  }

  return c.json({ ok: true });
});

// POST /api/sign/:token/sign
signingRouter.post('/:token/sign', zValidator('json', SubmitSignatureInputSchema), async (c) => {
  const token = c.req.param('token');
  const tokenRow = await fetchToken(token);

  if (!tokenRow) return c.json({ error: 'Token not found' }, 404);
  if (tokenRow.expiresAt < new Date() || tokenRow.usedAt) {
    return c.json({ error: 'Token expired or already used' }, 410);
  }

  const { signerName, signatures: sigData } = c.req.valid('json');
  const { signer } = tokenRow;
  const { contract } = signer;

  const ipAddress =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    c.req.header('x-real-ip') ??
    '0.0.0.0';
  const userAgent = c.req.header('user-agent');

  // Insert signatures
  if (sigData.length > 0) {
    await db.insert(signatures).values(
      sigData.map((s) => ({
        signerId: signer.id,
        contractFieldId: s.contractFieldId,
        signatureType: s.signatureType,
        signatureData: s.signatureData,
        ipAddress,
        userAgent,
      }))
    );
  }

  // Update signer status and name
  await db
    .update(signers)
    .set({ status: 'signed', name: signerName, updatedAt: new Date() })
    .where(eq(signers.id, signer.id));

  // Mark token as used
  await db
    .update(signingTokens)
    .set({ usedAt: new Date() })
    .where(eq(signingTokens.id, tokenRow.id));

  // Check if all signers have signed
  const allSigners = await db.query.signers.findMany({
    where: eq(signers.contractId, contract.id),
  });

  // Include the just-signed signer (who still has old status in DB moment)
  const allSigned = allSigners.every(
    (s) => s.status === 'signed' || s.id === signer.id
  );

  let contractStatus: string = contract.status;

  if (allSigned) {
    await db
      .update(contracts)
      .set({ status: 'completed', updatedAt: new Date() })
      .where(eq(contracts.id, contract.id));
    contractStatus = 'completed';

    // Gather all signatures for PDF
    const allSignerRows = await db.query.signers.findMany({
      where: eq(signers.contractId, contract.id),
      with: { signatures: true },
    });
    const allFields = contract.contractFields;

    const allSignatureData = allSignerRows.flatMap((s) =>
      s.signatures.map((sig) => {
        const field = allFields.find((f) => f.id === sig.contractFieldId);
        return {
          signatureData: sig.signatureData,
          signatureType: sig.signatureType as 'drawn' | 'typed',
          label: field?.label ?? null,
        };
      })
    );

    const pdfBuffer = await generateContractPdf({
      contractTitle: contract.title,
      contractContent: contract.content,
      signatures: allSignatureData,
      senderName: contract.sender.name,
      signerNames: allSignerRows.map((s) => s.name),
    });

    const recipients = [
      contract.sender.email,
      ...allSignerRows.map((s) => s.email),
    ];

    for (const email of recipients) {
      await sendCompletion({
        to: email,
        recipientName: null,
        contractTitle: contract.title,
        pdfBuffer,
      });
    }
  }

  return c.json({ ok: true, contractStatus });
});

// POST /api/sign/:token/decline
const declineSchema = z.object({ reason: z.string().optional() });

signingRouter.post('/:token/decline', zValidator('json', declineSchema), async (c) => {
  const token = c.req.param('token');
  const tokenRow = await fetchToken(token);

  if (!tokenRow) return c.json({ error: 'Token not found' }, 404);
  if (tokenRow.expiresAt < new Date() || tokenRow.usedAt) {
    return c.json({ error: 'Token expired or already used' }, 410);
  }

  const { reason } = c.req.valid('json');
  const { signer } = tokenRow;
  const { contract } = signer;

  await db
    .update(signers)
    .set({ status: 'declined', updatedAt: new Date() })
    .where(eq(signers.id, signer.id));

  await db
    .update(signingTokens)
    .set({ usedAt: new Date() })
    .where(eq(signingTokens.id, tokenRow.id));

  await sendDeclineNotification({
    to: contract.sender.email,
    signerEmail: signer.email,
    contractTitle: contract.title,
    reason,
  });

  return c.json({ ok: true });
});

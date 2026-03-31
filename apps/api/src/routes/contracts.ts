import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq, and, count, sql } from 'drizzle-orm';
import crypto from 'node:crypto';
import { db } from '../db/index.js';
import {
  contracts,
  contractFields,
  signers,
  signingTokens,
  users,
} from '../db/schema.js';
import { jwtAuth } from '../middleware/jwtAuth.js';
import {
  ContractStatusSchema,
  ContractFieldInputSchema,
  SendContractInputSchema,
} from '@contract-signing/shared';
import { sendSignRequest } from '../services/email.js';
import { generateContractPdf } from '../services/pdf.js';

export const contractsRouter = new Hono();

// All contract routes require auth
contractsRouter.use('*', jwtAuth);

// GET /api/contracts
const listQuerySchema = z.object({
  status: ContractStatusSchema.optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(20),
});

contractsRouter.get('/', zValidator('query', listQuerySchema), async (c) => {
  const { status, page, limit } = c.req.valid('query');
  const userId = c.get('jwtPayload').sub;
  const offset = (page - 1) * limit;

  const where = status
    ? and(eq(contracts.senderId, userId), eq(contracts.status, status))
    : eq(contracts.senderId, userId);

  const [rows, totalRows] = await Promise.all([
    db.query.contracts.findMany({
      where,
      limit,
      offset,
      orderBy: (t, { desc }) => [desc(t.createdAt)],
      with: {
        signers: { columns: { id: true, status: true } },
      },
    }),
    db
      .select({ count: count() })
      .from(contracts)
      .where(where)
      .then((r) => r[0]?.count ?? 0),
  ]);

  const contractList = rows.map((c) => ({
    id: c.id,
    title: c.title,
    status: c.status,
    expiresAt: c.expiresAt?.toISOString(),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    signerCount: c.signers.length,
    signedCount: c.signers.filter((s) => s.status === 'signed').length,
  }));

  return c.json({ contracts: contractList, total: Number(totalRows), page, limit });
});

// POST /api/contracts
const createContractSchema = z.object({
  title: z.string().min(1),
  content: z.string(),
});

contractsRouter.post('/', zValidator('json', createContractSchema), async (c) => {
  const { title, content } = c.req.valid('json');
  const userId = c.get('jwtPayload').sub;

  const [contract] = await db
    .insert(contracts)
    .values({ senderId: userId, title, content })
    .returning();

  return c.json({
    contract: formatContract(contract, [], []),
  }, 201);
});

// GET /api/contracts/:id
contractsRouter.get('/:id', async (c) => {
  const contractId = c.req.param('id');
  const userId = c.get('jwtPayload').sub;

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
    with: {
      contractFields: { orderBy: (t, { asc }) => [asc(t.sortOrder)] },
      signers: { orderBy: (t, { asc }) => [asc(t.orderIndex)] },
    },
  });

  if (!contract) return c.json({ error: 'Not found' }, 404);
  if (contract.senderId !== userId) return c.json({ error: 'Forbidden' }, 403);

  return c.json({ contract: formatContract(contract, contract.contractFields, contract.signers) });
});

// PATCH /api/contracts/:id
const patchContractSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.string().optional(),
  fields: z.array(ContractFieldInputSchema).optional(),
});

contractsRouter.patch('/:id', zValidator('json', patchContractSchema), async (c) => {
  const contractId = c.req.param('id');
  const userId = c.get('jwtPayload').sub;
  const body = c.req.valid('json');

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
  });
  if (!contract) return c.json({ error: 'Not found' }, 404);
  if (contract.senderId !== userId) return c.json({ error: 'Forbidden' }, 403);
  if (contract.status !== 'draft') return c.json({ error: 'Contract is not in draft status' }, 409);

  const updates: Partial<typeof contracts.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (body.title) updates.title = body.title;
  if (body.content !== undefined) updates.content = body.content;

  await db.update(contracts).set(updates).where(eq(contracts.id, contractId));

  if (body.fields !== undefined) {
    await db.delete(contractFields).where(eq(contractFields.contractId, contractId));
    if (body.fields.length > 0) {
      await db.insert(contractFields).values(
        body.fields.map((f) => ({
          contractId,
          signerIndex: f.signerIndex,
          fieldType: f.fieldType,
          label: f.label,
          required: f.required,
          sortOrder: f.sortOrder,
        }))
      );
    }
  }

  const updated = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
    with: {
      contractFields: { orderBy: (t, { asc }) => [asc(t.sortOrder)] },
      signers: { orderBy: (t, { asc }) => [asc(t.orderIndex)] },
    },
  });

  return c.json({ contract: formatContract(updated!, updated!.contractFields, updated!.signers) });
});

// DELETE /api/contracts/:id
contractsRouter.delete('/:id', async (c) => {
  const contractId = c.req.param('id');
  const userId = c.get('jwtPayload').sub;

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
  });
  if (!contract) return c.json({ error: 'Not found' }, 404);
  if (contract.senderId !== userId) return c.json({ error: 'Forbidden' }, 403);
  if (contract.status !== 'draft') return c.json({ error: 'Contract is not in draft status' }, 409);

  await db.delete(contracts).where(eq(contracts.id, contractId));
  return c.body(null, 204);
});

// POST /api/contracts/:id/send
contractsRouter.post('/:id/send', zValidator('json', SendContractInputSchema), async (c) => {
  const contractId = c.req.param('id');
  const userId = c.get('jwtPayload').sub;
  const { signers: signerInputs, expiresInDays } = c.req.valid('json');

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
  });
  if (!contract) return c.json({ error: 'Not found' }, 404);
  if (contract.senderId !== userId) return c.json({ error: 'Forbidden' }, 403);
  if (contract.status !== 'draft') return c.json({ error: 'Contract already sent' }, 409);

  const sender = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!sender) return c.json({ error: 'Sender not found' }, 404);

  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);

  // Update contract status
  await db.update(contracts).set({ status: 'sent', expiresAt, updatedAt: new Date() }).where(eq(contracts.id, contractId));

  // Create signers and tokens
  const insertedSigners = await db
    .insert(signers)
    .values(
      signerInputs.map((s, i) => ({
        contractId,
        email: s.email,
        name: s.name,
        orderIndex: i,
      }))
    )
    .returning();

  const frontendUrl = process.env['FRONTEND_URL'] ?? 'http://localhost:5173';

  for (const signer of insertedSigners) {
    const token = crypto.randomBytes(32).toString('hex');
    await db.insert(signingTokens).values({
      signerId: signer.id,
      token,
      expiresAt,
    });

    const signerInput = signerInputs.find((s) => s.email === signer.email);
    await sendSignRequest({
      to: signer.email,
      signerName: signerInput?.name ?? null,
      senderName: sender.name,
      contractTitle: contract.title,
      signingLink: `${frontendUrl}/sign/${token}`,
      expiresAt,
    });
  }

  const updated = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
    with: {
      contractFields: { orderBy: (t, { asc }) => [asc(t.sortOrder)] },
      signers: { orderBy: (t, { asc }) => [asc(t.orderIndex)] },
    },
  });

  return c.json({ contract: formatContract(updated!, updated!.contractFields, updated!.signers) });
});

// GET /api/contracts/:id/pdf
contractsRouter.get('/:id/pdf', async (c) => {
  const contractId = c.req.param('id');
  const userId = c.get('jwtPayload').sub;

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
    with: {
      contractFields: true,
      signers: {
        with: { signatures: true },
      },
    },
  });
  if (!contract) return c.json({ error: 'Not found' }, 404);
  if (contract.senderId !== userId) return c.json({ error: 'Forbidden' }, 403);
  if (contract.status !== 'completed') return c.json({ error: 'Contract not yet completed' }, 409);

  const sender = await db.query.users.findFirst({ where: eq(users.id, userId) });

  const allSignatures = contract.signers.flatMap((s) =>
    s.signatures.map((sig) => {
      const field = contract.contractFields.find((f) => f.id === sig.contractFieldId);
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
    signatures: allSignatures,
    senderName: sender?.name ?? 'Unknown',
    signerNames: contract.signers.map((s) => s.name),
  });

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="contract-${contractId}.pdf"`,
    },
  });
});

// Helper
function formatContract(
  contract: {
    id: string;
    senderId: string;
    title: string;
    content: string;
    status: string;
    expiresAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  },
  fields: Array<{
    id: string;
    contractId: string;
    signerIndex: number;
    fieldType: string;
    label: string | null;
    required: boolean;
    sortOrder: number;
  }>,
  signerList: Array<{
    id: string;
    contractId: string;
    email: string;
    name: string | null;
    orderIndex: number;
    status: string;
    updatedAt: Date;
  }>
) {
  return {
    id: contract.id,
    senderId: contract.senderId,
    title: contract.title,
    content: contract.content,
    status: contract.status,
    expiresAt: contract.expiresAt?.toISOString(),
    createdAt: contract.createdAt.toISOString(),
    updatedAt: contract.updatedAt.toISOString(),
    fields: fields.map((f) => ({
      id: f.id,
      contractId: f.contractId,
      signerIndex: f.signerIndex,
      fieldType: f.fieldType,
      label: f.label ?? undefined,
      required: f.required,
      sortOrder: f.sortOrder,
    })),
    signers: signerList.map((s) => ({
      id: s.id,
      contractId: s.contractId,
      email: s.email,
      name: s.name ?? undefined,
      orderIndex: s.orderIndex,
      status: s.status,
      updatedAt: s.updatedAt.toISOString(),
    })),
  };
}

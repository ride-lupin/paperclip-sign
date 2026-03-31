import { z } from 'zod';

export const ContractStatusSchema = z.enum(['draft', 'sent', 'completed', 'expired']);
export type ContractStatus = z.infer<typeof ContractStatusSchema>;

export const ContractFieldTypeSchema = z.enum(['signature', 'date', 'text']);
export type ContractFieldType = z.infer<typeof ContractFieldTypeSchema>;

export const ContractFieldSchema = z.object({
  id: z.string().uuid(),
  contractId: z.string().uuid(),
  signerIndex: z.number().int().min(0),
  fieldType: ContractFieldTypeSchema,
  label: z.string().optional(),
  required: z.boolean(),
  sortOrder: z.number().int(),
});
export type ContractField = z.infer<typeof ContractFieldSchema>;

export const ContractFieldInputSchema = z.object({
  signerIndex: z.number().int().min(0).default(0),
  fieldType: ContractFieldTypeSchema,
  label: z.string().optional(),
  required: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});
export type ContractFieldInput = z.infer<typeof ContractFieldInputSchema>;

export const SignerStatusSchema = z.enum(['pending', 'viewed', 'signed', 'declined']);
export type SignerStatus = z.infer<typeof SignerStatusSchema>;

export const SignerSchema = z.object({
  id: z.string().uuid(),
  contractId: z.string().uuid(),
  email: z.string().email(),
  name: z.string().optional(),
  orderIndex: z.number().int(),
  status: SignerStatusSchema,
  updatedAt: z.string().datetime(),
});
export type Signer = z.infer<typeof SignerSchema>;

export const ContractSchema = z.object({
  id: z.string().uuid(),
  senderId: z.string().uuid(),
  title: z.string(),
  content: z.string(),
  status: ContractStatusSchema,
  expiresAt: z.string().datetime().optional(),
  fields: z.array(ContractFieldSchema),
  signers: z.array(SignerSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Contract = z.infer<typeof ContractSchema>;

export const ContractSummarySchema = ContractSchema.pick({
  id: true,
  title: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  signerCount: z.number().int(),
  signedCount: z.number().int(),
});
export type ContractSummary = z.infer<typeof ContractSummarySchema>;

export const SendContractInputSchema = z.object({
  signers: z
    .array(
      z.object({
        email: z.string().email(),
        name: z.string().optional(),
      })
    )
    .min(1),
  expiresInDays: z.number().int().min(1).max(365).default(30),
});
export type SendContractInput = z.infer<typeof SendContractInputSchema>;

export const SignatureDataInputSchema = z.object({
  contractFieldId: z.string().uuid(),
  signatureType: z.enum(['drawn', 'typed']),
  signatureData: z.string().min(1),
});

export const SubmitSignatureInputSchema = z.object({
  signerName: z.string().min(1),
  signatures: z.array(SignatureDataInputSchema),
});
export type SubmitSignatureInput = z.infer<typeof SubmitSignatureInputSchema>;

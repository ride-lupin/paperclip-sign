import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Helper for timestamptz columns
const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    createdAt: tstz('created_at').notNull().default(sql`now()`),
    updatedAt: tstz('updated_at').notNull().default(sql`now()`),
  },
  (t) => ({
    emailIdx: index('idx_users_email').on(t.email),
  })
);

export const contracts = pgTable(
  'contracts',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id),
    title: text('title').notNull(),
    content: text('content').notNull(),
    status: text('status', {
      enum: ['draft', 'sent', 'completed', 'expired'],
    })
      .notNull()
      .default('draft'),
    expiresAt: tstz('expires_at'),
    createdAt: tstz('created_at').notNull().default(sql`now()`),
    updatedAt: tstz('updated_at').notNull().default(sql`now()`),
  },
  (t) => ({
    senderIdx: index('idx_contracts_sender_id').on(t.senderId),
    statusIdx: index('idx_contracts_status').on(t.status),
    expiresAtIdx: index('idx_contracts_expires_at').on(t.expiresAt),
  })
);

export const contractFields = pgTable(
  'contract_fields',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    contractId: uuid('contract_id')
      .notNull()
      .references(() => contracts.id, { onDelete: 'cascade' }),
    signerIndex: integer('signer_index').notNull().default(0),
    fieldType: text('field_type', {
      enum: ['signature', 'date', 'text'],
    }).notNull(),
    label: text('label'),
    required: boolean('required').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: tstz('created_at').notNull().default(sql`now()`),
  },
  (t) => ({
    contractIdx: index('idx_contract_fields_contract_id').on(t.contractId),
  })
);

export const signers = pgTable(
  'signers',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    contractId: uuid('contract_id')
      .notNull()
      .references(() => contracts.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    name: text('name'),
    orderIndex: integer('order_index').notNull().default(0),
    status: text('status', {
      enum: ['pending', 'viewed', 'signed', 'declined'],
    })
      .notNull()
      .default('pending'),
    createdAt: tstz('created_at').notNull().default(sql`now()`),
    updatedAt: tstz('updated_at').notNull().default(sql`now()`),
  },
  (t) => ({
    contractIdx: index('idx_signers_contract_id').on(t.contractId),
    uniqueContractEmail: uniqueIndex('uniq_signers_contract_email').on(
      t.contractId,
      t.email
    ),
  })
);

export const signingTokens = pgTable(
  'signing_tokens',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    signerId: uuid('signer_id')
      .notNull()
      .references(() => signers.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    expiresAt: tstz('expires_at').notNull(),
    usedAt: tstz('used_at'),
    createdAt: tstz('created_at').notNull().default(sql`now()`),
  },
  (t) => ({
    tokenIdx: index('idx_signing_tokens_token').on(t.token),
  })
);

export const signatures = pgTable(
  'signatures',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    signerId: uuid('signer_id')
      .notNull()
      .references(() => signers.id, { onDelete: 'cascade' }),
    contractFieldId: uuid('contract_field_id').references(
      () => contractFields.id
    ),
    signatureType: text('signature_type', {
      enum: ['drawn', 'typed'],
    }).notNull(),
    signatureData: text('signature_data').notNull(),
    signedAt: tstz('signed_at').notNull().default(sql`now()`),
    ipAddress: text('ip_address').notNull(),
    userAgent: text('user_agent'),
  },
  (t) => ({
    signerIdx: index('idx_signatures_signer_id').on(t.signerId),
  })
);

// Relations
import { relations } from 'drizzle-orm';

export const usersRelations = relations(users, ({ many }) => ({
  contracts: many(contracts),
}));

export const contractsRelations = relations(contracts, ({ one, many }) => ({
  sender: one(users, { fields: [contracts.senderId], references: [users.id] }),
  contractFields: many(contractFields),
  signers: many(signers),
}));

export const contractFieldsRelations = relations(contractFields, ({ one, many }) => ({
  contract: one(contracts, { fields: [contractFields.contractId], references: [contracts.id] }),
  signatures: many(signatures),
}));

export const signersRelations = relations(signers, ({ one, many }) => ({
  contract: one(contracts, { fields: [signers.contractId], references: [contracts.id] }),
  signingTokens: many(signingTokens),
  signatures: many(signatures),
}));

export const signingTokensRelations = relations(signingTokens, ({ one }) => ({
  signer: one(signers, { fields: [signingTokens.signerId], references: [signers.id] }),
}));

export const signaturesRelations = relations(signatures, ({ one }) => ({
  signer: one(signers, { fields: [signatures.signerId], references: [signers.id] }),
  contractField: one(contractFields, {
    fields: [signatures.contractFieldId],
    references: [contractFields.id],
  }),
}));

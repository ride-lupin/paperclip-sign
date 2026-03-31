import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { sign } from 'hono/jwt';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { jwtAuth } from '../middleware/jwtAuth.js';
import { RegisterInputSchema, LoginInputSchema } from '@contract-signing/shared';

export const authRouter = new Hono();

authRouter.post('/register', zValidator('json', RegisterInputSchema), async (c) => {
  const { email, name, password } = c.req.valid('json');

  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing) {
    return c.json({ error: 'Email already taken' }, 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db
    .insert(users)
    .values({ email, name, passwordHash })
    .returning({
      id: users.id,
      email: users.email,
      name: users.name,
      createdAt: users.createdAt,
    });

  const secret = process.env['JWT_SECRET']!;
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60; // 7d
  const token = await sign({ sub: user.id, email: user.email, name: user.name, exp }, secret);

  return c.json(
    {
      user: { ...user, createdAt: user.createdAt.toISOString() },
      token,
    },
    201
  );
});

authRouter.post('/login', zValidator('json', LoginInputSchema), async (c) => {
  const { email, password } = c.req.valid('json');

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return c.json({ error: 'Invalid credentials' }, 401);
  }

  const secret = process.env['JWT_SECRET']!;
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
  const token = await sign({ sub: user.id, email: user.email, name: user.name, exp }, secret);

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt.toISOString(),
    },
    token,
  });
});

authRouter.get('/me', jwtAuth, async (c) => {
  const payload = c.get('jwtPayload');
  const user = await db.query.users.findFirst({
    where: eq(users.id, payload.sub),
    columns: { id: true, email: true, name: true, createdAt: true },
  });

  if (!user) {
    return c.json({ error: 'User not found' }, 404);
  }

  return c.json({
    user: { ...user, createdAt: user.createdAt.toISOString() },
  });
});

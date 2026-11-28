import { hash } from 'bcryptjs';
import { describe, expect, it } from 'vitest';

import { BcryptHasher } from '../bcrypt-hasher.js';

describe('BcryptHasher', () => {
  it('authentication C15 verifies a bcryptjs hash of cost 10 through BcryptHasher', async () => {
    // The cost `npx prisma db seed` hashes the first Administrator's password with.
    const stored = await hash('change-me-123', 10);
    expect(stored).toMatch(/^\$2[aby]\$10\$/);

    const hasher = new BcryptHasher();
    expect(await hasher.compare('change-me-123', stored)).toBe(true);
    expect(await hasher.compare('change-me-124', stored)).toBe(false);
  });
});

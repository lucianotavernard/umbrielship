import { Encrypter } from '@/package/shared/module/cryptography/contracts/encrypter.js';

export class FakeEncrypter implements Encrypter {
  async encrypt(payload: { sub: string }): Promise<string> {
    return JSON.stringify(payload);
  }
}

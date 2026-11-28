import { Injectable } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';

import { Encrypter } from '@/package/shared/module/cryptography/contracts/encrypter.js';

@Injectable()
export class JwtEncrypter implements Encrypter {
  constructor(private tokenService: TokenService) {}

  async encrypt({ sub }: { sub: string }): Promise<string> {
    const { accessToken } = await this.tokenService.issue(sub);

    return accessToken;
  }
}

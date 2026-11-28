import { Injectable } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';

import { Encrypter } from '@/package/shared/module/cryptography/contracts/encrypter.js';

@Injectable()
export class JwtEncrypter implements Encrypter {
  constructor(private tokenService: TokenService) {}

  async encrypt({ sub, ...claims }: Record<string, unknown>): Promise<string> {
    if (typeof sub !== 'string') {
      throw new TypeError('A token needs the User id as a string sub');
    }

    const { accessToken } = await this.tokenService.issue(sub, { claims });

    return accessToken;
  }
}

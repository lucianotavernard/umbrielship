import { Module } from '@nestjs/common';
import { MailModule as NestMailModule, SmtpTransport } from '@nestjs/mail';

import { ConfigModule } from '../config/config.module.js';
import { ConfigService } from '../config/config.service.js';

// Registers the package's global Mailer on SMTP. The transport keeps the package's TLS defaults:
// STARTTLS is required except on a loopback host such as the local Mailpit, and port 465 uses TLS
// from the first byte.
@Module({
  imports: [
    NestMailModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const user = configService.get('mail.user');
        const pass = configService.get('mail.pass');

        return {
          transport: new SmtpTransport({
            host: configService.get('mail.host'),
            port: configService.get('mail.port'),
            // A local catcher such as Mailpit takes mail without authentication.
            ...(user && pass ? { auth: { user, pass } } : {}),
          }),
          from: configService.get('mail.from'),
          // The Invitation delivery queue retries each send; the mailer makes one attempt per job attempt.
          retry: false,
        };
      },
    }),
  ],
})
export class MailModule {}

import {
  createServer,
  type AddressInfo,
  type Server,
  type Socket,
} from 'node:net';

export type SmtpSession = {
  // Every command line the client sent on this connection, in order.
  commands: string[];
  messages: string[];
};

// A plaintext SMTP server on 127.0.0.1 that offers AUTH PLAIN and never STARTTLS. It accepts every
// message and records each connection, so a spec can see what a real SmtpTransport sent.
export class FakeSmtpServer {
  readonly sessions: SmtpSession[] = [];
  // `rcptReply` replaces the line answered to RCPT TO, such as a malformed reply.
  constructor(private readonly options: { rcptReply?: string } = {}) {}

  private readonly sockets = new Set<Socket>();
  private server?: Server;

  async start(): Promise<number> {
    const server = createServer((socket) => this.serve(socket));
    this.server = server;
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    return (server.address() as AddressInfo).port;
  }

  async stop(): Promise<void> {
    for (const socket of this.sockets) socket.destroy();
    await new Promise<void>((resolve) =>
      this.server ? this.server.close(() => resolve()) : resolve(),
    );
  }

  get commands(): string[] {
    return this.sessions.flatMap(({ commands }) => commands);
  }

  private serve(socket: Socket) {
    const session: SmtpSession = { commands: [], messages: [] };
    this.sessions.push(session);
    this.sockets.add(socket);
    socket.on('close', () => this.sockets.delete(socket));
    socket.on('error', () => undefined);

    let buffer = '';
    let message: string | undefined;
    let awaitingCredentials = false;
    const reply = (line: string) => socket.write(`${line}\r\n`);

    reply('220 fake.test ESMTP');
    socket.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      for (
        let end = buffer.indexOf('\r\n');
        end !== -1;
        end = buffer.indexOf('\r\n')
      ) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);

        if (message !== undefined) {
          if (line === '.') {
            session.messages.push(message);
            message = undefined;
            reply('250 2.0.0 queued');
          } else {
            message += `${line}\r\n`;
          }
          continue;
        }
        if (awaitingCredentials) {
          awaitingCredentials = false;
          session.commands.push(`AUTH PLAIN ${line}`);
          reply('235 2.7.0 accepted');
          continue;
        }

        session.commands.push(line);
        const [verb, mechanism, initial] = line.split(' ');
        switch (verb.toUpperCase()) {
          case 'EHLO':
            socket.write('250-fake.test\r\n250-AUTH PLAIN\r\n250 8BITMIME\r\n');
            break;
          case 'HELO':
            reply('250 fake.test');
            break;
          case 'AUTH':
            if (mechanism?.toUpperCase() !== 'PLAIN')
              reply('504 5.5.4 PLAIN only');
            else if (initial) reply('235 2.7.0 accepted');
            else {
              awaitingCredentials = true;
              reply('334 ');
            }
            break;
          case 'RCPT':
            reply(this.options.rcptReply ?? '250 2.0.0 ok');
            break;
          case 'MAIL':
          case 'RSET':
          case 'NOOP':
            reply('250 2.0.0 ok');
            break;
          case 'DATA':
            message = '';
            reply('354 go ahead');
            break;
          case 'QUIT':
            reply('221 2.0.0 bye');
            socket.end();
            break;
          default:
            reply('502 5.5.2 not implemented');
        }
      }
    });
  }
}

export abstract class Encrypter {
  // The token carries only the User (AGENTS.md), never a Role or an Organization.
  abstract encrypt(payload: { sub: string }): Promise<string>;
}

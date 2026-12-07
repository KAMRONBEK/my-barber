export interface AdminUser {
  login: string;
  /** bcrypt hash. The password itself is never stored anywhere. */
  hash: string;
}

/** `login:hash,login:hash`. A bcrypt hash has no `:` or `,`, so the split is safe. */
export function parseAdminUsers(raw: string | undefined): AdminUser[] {
  return (raw ?? '')
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .flatMap(part => {
      const i = part.indexOf(':');
      const login = part.slice(0, i).trim();
      const hash = part.slice(i + 1).trim();
      return i > 0 && login && hash ? [{ login, hash }] : [];
    });
}

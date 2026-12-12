import { User } from '../../database/entities/user.entity';

/** A copy of the user without the password hash, safe to send to clients. */
export function withoutPasswordHash(user: User): Omit<User, 'passwordHash'> {
  const copy: Partial<User> = { ...user };
  delete copy.passwordHash;
  return copy as Omit<User, 'passwordHash'>;
}

/** Trims a value and treats a blank result as "not provided". */
export function blankToUndefined(value?: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed === '' ? undefined : trimmed;
}

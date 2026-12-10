export type PasswordChecks = {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  special: boolean;
};

export function getPasswordChecks(password: string): PasswordChecks {
  return {
    length: password.length >= 8,
    upper: /[A-ZА-ЯІЇЄҐ]/.test(password),
    lower: /[a-zа-яіїєґ]/.test(password),
    digit: /\d/.test(password),
    special: /[^A-Za-zА-Яа-яІіЇїЄєҐґ0-9\s]/.test(password),
  };
}

export function passwordScore(checks: PasswordChecks): number {
  return Object.values(checks).filter(Boolean).length;
}

export function isPasswordAcceptable(password: string): boolean {
  const c = getPasswordChecks(password);
  return c.length && c.upper && c.lower && c.digit;
}

export type StrengthLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

export function passwordStrengthLevel(password: string): StrengthLevel {
  if (!password) return 'empty';
  const score = passwordScore(getPasswordChecks(password));
  if (score <= 2) return 'weak';
  if (score === 3) return 'fair';
  if (score === 4) return 'good';
  return 'strong';
}

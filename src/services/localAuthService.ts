/**
 * Standalone client-side authentication service.
 * Completely independent of Google Cloud / Firebase — stores salted PBKDF2
 * password hashes and sessions in localStorage so the app works immediately
 * without any external cloud project, ready to swap to your own cloud API.
 */

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  emailVerified: boolean;
}

interface StoredAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

const ACCOUNTS_KEY = 'billmate_local_accounts_v1';
const SESSION_KEY = 'billmate_local_session_v1';

type AuthListener = (user: AuthUser | null) => void;
const listeners = new Set<AuthListener>();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function derivePasswordHash(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = hexToBytes(saltHex);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function generateUid(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return `usr_${bytesToHex(bytes)}`;
}

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function toPublicUser(acc: StoredAccount): AuthUser {
  return {
    uid: acc.uid,
    email: acc.email,
    displayName: acc.displayName,
    photoURL: acc.photoURL,
    emailVerified: true,
  };
}

function emitAuthChange(user: AuthUser | null): void {
  listeners.forEach((cb) => {
    try {
      cb(user);
    } catch {
      // Ignore listener errors so other subscribers stay in sync.
    }
  });
}

export function getCurrentAuthUser(): AuthUser | null {
  try {
    const uid = localStorage.getItem(SESSION_KEY);
    if (!uid) return null;
    const acc = readAccounts().find((a) => a.uid === uid);
    return acc ? toPublicUser(acc) : null;
  } catch {
    return null;
  }
}

export function subscribeAuthState(cb: AuthListener): () => void {
  listeners.add(cb);
  // Emit current session asynchronously on subscription like standard auth providers.
  queueMicrotask(() => cb(getCurrentAuthUser()));
  return () => {
    listeners.delete(cb);
  };
}

export async function signUpLocalEmail(
  name: string,
  email: string,
  password: string
): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLowerCase();
  const displayName = name.trim() || normalizedEmail.split('@')[0] || 'User';

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const accounts = readAccounts();
  if (accounts.some((a) => a.email === normalizedEmail)) {
    throw new Error('An account with this email already exists on this device.');
  }

  const salt = generateSalt();
  const passwordHash = await derivePasswordHash(password, salt);
  const newAccount: StoredAccount = {
    uid: generateUid(),
    email: normalizedEmail,
    displayName: displayName.slice(0, 120),
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  writeAccounts([...accounts, newAccount]);
  localStorage.setItem(SESSION_KEY, newAccount.uid);

  const user = toPublicUser(newAccount);
  emitAuthChange(user);
  return user;
}

export async function signInLocalEmail(email: string, password: string): Promise<AuthUser> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    throw new Error('Please enter both your email and password.');
  }

  const accounts = readAccounts();
  const account = accounts.find((a) => a.email === normalizedEmail);
  if (!account) {
    throw new Error('No account found for that email on this device.');
  }

  const hash = await derivePasswordHash(password, account.salt);
  if (hash !== account.passwordHash) {
    throw new Error('Invalid email or password.');
  }

  localStorage.setItem(SESSION_KEY, account.uid);
  const user = toPublicUser(account);
  emitAuthChange(user);
  return user;
}

export async function requestLocalPasswordReset(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  throw new Error(
    'Password reset emails are disabled because no external Google Cloud or email backend is connected. Connect your own cloud email provider to enable password recovery links.'
  );
}

export async function signOutLocal(): Promise<void> {
  localStorage.removeItem(SESSION_KEY);
  emitAuthChange(null);
}

export async function deleteLocalAccount(uid: string): Promise<void> {
  const remaining = readAccounts().filter((a) => a.uid !== uid);
  writeAccounts(remaining);
  if (localStorage.getItem(SESSION_KEY) === uid) {
    localStorage.removeItem(SESSION_KEY);
  }
  emitAuthChange(null);
}

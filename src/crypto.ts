export interface EncryptedEnvelope {
  salt: string;
  iv: string;
  ciphertext: string;
  iterations: number;
}

export interface EncryptedStageRecord {
  stage: number;
  label: string;
  primary: EncryptedEnvelope;
  override: EncryptedEnvelope;
}

export interface EncryptedBundle {
  version: number;
  generatedAt: string;
  stages: EncryptedStageRecord[];
}

const DEFAULT_ITERATIONS = 150_000;

/**
 * Normalizes user-entered stage keys so whitespace and casing differences do not stall the party.
 */
export function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "-");
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function requireSubtle(): SubtleCrypto {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error(
      "WebCrypto API (crypto.subtle) is unavailable. Serve this app over https:// or http://localhost (never file://)."
    );
  }
  return globalThis.crypto.subtle;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  const subtle = requireSubtle();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    usage
  );
}

/**
 * Encrypts a JSON-serializable payload with PBKDF2-HMAC-SHA-256 + AES-256-GCM.
 */
export async function encryptEnvelope<T>(
  payload: T,
  passphrase: string,
  iterations = DEFAULT_ITERATIONS
): Promise<EncryptedEnvelope> {
  const subtle = requireSubtle();
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  globalThis.crypto.getRandomValues(salt);
  globalThis.crypto.getRandomValues(iv);

  const key = await deriveAesKey(passphrase, salt, iterations, ["encrypt"]);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const encrypted = await subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);

  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iterations
  };
}

/**
 * Decrypts an AES-256-GCM envelope using the supplied passphrase.
 */
export async function decryptEnvelope<T>(
  envelope: EncryptedEnvelope,
  passphrase: string
): Promise<T> {
  const subtle = requireSubtle();
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);

  const key = await deriveAesKey(passphrase, salt, envelope.iterations, ["decrypt"]);
  const decrypted = await subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  const jsonText = new TextDecoder().decode(decrypted);
  return JSON.parse(jsonText) as T;
}

/**
 * Attempts to decrypt a stage record using either the puzzle key or the host override key.
 */
export async function decryptStage<T>(
  record: EncryptedStageRecord,
  input: string,
  isOverride = false
): Promise<T> {
  const normalized = normalizeKey(input);
  if (!normalized) {
    throw new Error("Empty decryption key");
  }
  const passphrase = isOverride ? `${normalized}::stage${record.stage}` : normalized;
  const envelope = isOverride ? record.override : record.primary;
  return decryptEnvelope<T>(envelope, passphrase);
}

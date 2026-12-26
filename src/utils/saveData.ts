export interface ElementArenaSave {
  w: [number, number, number, number];
  bolt: 0 | 1;
  sec: 0 | 1;
  champ: number;
  best: number;
  hs: number;
  ak: number;
  ap: number;
}

export const SAVE_STORAGE_KEY = 'elementArena';
export const UID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 32;
export const EMAIL_MAX = 254;

export const DEFAULT_SAVE: ElementArenaSave = {
  w: [0, 0, 0, 0],
  bolt: 0,
  sec: 0,
  champ: 0,
  best: 0,
  hs: 0,
  ak: 0,
  ap: 0,
};

function clampInt(value: unknown, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(max, Math.floor(num));
}

function toFlag(value: unknown): 0 | 1 {
  return Number(value) ? 1 : 0;
}

export function sanitizeSave(input: unknown): ElementArenaSave {
  const src = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
  const rawW = Array.isArray(src.w) ? src.w : [];
  return {
    w: [
      clampInt(rawW[0], 100000),
      clampInt(rawW[1], 100000),
      clampInt(rawW[2], 100000),
      clampInt(rawW[3], 100000),
    ],
    bolt: toFlag(src.bolt),
    sec: toFlag(src.sec),
    champ: clampInt(src.champ, 100000),
    best: clampInt(src.best, 100000),
    hs: clampInt(src.hs, 100000000),
    ak: clampInt(src.ak, 1000000),
    ap: clampInt(src.ap, 1000000),
  };
}

export function mergeSaves(local: ElementArenaSave, cloud: ElementArenaSave): ElementArenaSave {
  const a = sanitizeSave(local);
  const b = sanitizeSave(cloud);
  return {
    w: [
      Math.max(a.w[0], b.w[0]),
      Math.max(a.w[1], b.w[1]),
      Math.max(a.w[2], b.w[2]),
      Math.max(a.w[3], b.w[3]),
    ],
    bolt: a.bolt || b.bolt ? 1 : 0,
    sec: a.sec || b.sec ? 1 : 0,
    champ: Math.max(a.champ, b.champ),
    best: Math.max(a.best, b.best),
    hs: Math.max(a.hs, b.hs),
    ak: Math.max(a.ak, b.ak),
    ap: Math.max(a.ap, b.ap),
  };
}

export function savesEqual(a: ElementArenaSave, b: ElementArenaSave): boolean {
  return (
    a.w[0] === b.w[0] &&
    a.w[1] === b.w[1] &&
    a.w[2] === b.w[2] &&
    a.w[3] === b.w[3] &&
    a.bolt === b.bolt &&
    a.sec === b.sec &&
    a.champ === b.champ &&
    a.best === b.best &&
    a.hs === b.hs &&
    a.ak === b.ak &&
    a.ap === b.ap
  );
}

export function isValidUid(uid: string): boolean {
  return typeof uid === 'string' && uid.length >= 1 && uid.length <= 128 && UID_PATTERN.test(uid);
}

export function validateDisplayName(raw: string): { valid: boolean; value: string; error?: string } {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < DISPLAY_NAME_MIN) {
    return {
      valid: false,
      value: trimmed,
      error: `Oyuncu adı en az ${DISPLAY_NAME_MIN} karakter olmalı.`,
    };
  }
  if (trimmed.length > DISPLAY_NAME_MAX) {
    return {
      valid: false,
      value: trimmed,
      error: `Oyuncu adı en fazla ${DISPLAY_NAME_MAX} karakter olabilir.`,
    };
  }
  return { valid: true, value: trimmed };
}

export function deriveInitialDisplayName(displayName: string | null, email: string | null): string {
  const candidate = (displayName || email?.split('@')[0] || 'Oyuncu')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, DISPLAY_NAME_MAX);
  return candidate.length >= DISPLAY_NAME_MIN ? candidate : 'Oyuncu';
}

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Giriş penceresi kapatıldı. Tekrar deneyebilirsiniz.';
    case 'auth/popup-blocked':
      return 'Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verin.';
    case 'auth/cancelled-popup-request':
      return 'Giriş işlemi iptal edildi.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı hatası. Lütfen tekrar deneyin.';
    case 'auth/unauthorized-domain':
      return 'Bu alan adı henüz Firebase girişinde yetkilendirilmemiş.';
    default:
      return 'Hesap işlemi sırasında bir hata oluştu. Lütfen tekrar deneyin.';
  }
}

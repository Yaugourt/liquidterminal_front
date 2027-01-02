import type { StandardError } from '@/services/api/types';

const FAILED = 'Failed to create project';

/** What the back refuses before or after reading the fields, by its `code`. */
const BY_CODE: Record<string, string> = {
  PROJECT_ALREADY_EXISTS: 'This project is already listed, under this name or another spelling of it.',
  INVALID_CATEGORY_IDS: 'The categories could not be read. Choose them again.',
  FILE_TOO_LARGE: 'The image is too large: 5 MB at most.',
  TOO_MANY_FILES: 'Only one image file can be sent with a project. Remove the banner file and try again.',
  INVALID_FILE_TYPE: 'The image must be a JPG, PNG, GIF or WebP file.',
  MALICIOUS_FILE: 'This file is not a valid image. Choose another one.',
  UPLOAD_ERROR: 'The image could not be read. Choose another one.',
};

/** The name of each field in the form. Only these are ever shown. */
const FIELDS: Record<string, string> = {
  title: 'Title',
  desc: 'Description',
  logo: 'Logo',
  banner: 'Banner',
  token: 'Token address',
  twitter: 'Twitter',
  discord: 'Discord',
  telegram: 'Telegram',
  website: 'Website',
  categoryIds: 'Categories',
};

/** A sentence written for a person, as opposed to the output of a validator ("Invalid input: expected string, received undefined"). */
const isPlain = (message: unknown): message is string =>
  typeof message === 'string' && message.length > 0 && message.length <= 160 && !/[{}[\]"]|^Invalid (input|string)|expected .*received/i.test(message);

/** One sentence per refused field: the reason the back gives, or the name of the field when that reason is not one to show. */
function fieldReasons(details: unknown): string[] {
  if (!Array.isArray(details)) return [];
  const reasons = new Map<string, string>();
  for (const detail of details as Array<{ path?: unknown; message?: unknown } | null>) {
    const key = String(detail?.path ?? '').split('.').find((part) => Object.hasOwn(FIELDS, part));
    if (!key || reasons.has(key)) continue;
    reasons.set(key, isPlain(detail?.message) ? `${detail.message.replace(/\.$/, '')}.` : `${FIELDS[key]}: this value is not accepted.`);
  }
  return [...reasons.values()];
}

/** Why a project was not created, in words for the person who filled the form. Anything but a refusal (400) keeps the general message. */
export function creationFailure(error: unknown): string {
  const response = (error as Partial<StandardError> | null)?.response;
  if (response?.status !== 400) return FAILED;
  const { code, details } = (response.data ?? {}) as { code?: unknown; details?: unknown };
  if (typeof code === 'string' && Object.hasOwn(BY_CODE, code)) return BY_CODE[code];
  return fieldReasons(details).join(' ') || FAILED;
}

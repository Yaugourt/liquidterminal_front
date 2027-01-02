import type { StandardError } from '@/services/api/types';

/** How the refusals of one form are said. */
interface Wording {
  /** When there is no reason to give. */
  general: string;
  /** What the back refuses before or after reading the fields, by its `code`. */
  codes: Record<string, string>;
  /** The name of each field in the form. Only these are ever shown. */
  fields: Record<string, string>;
}

const PROJECT: Wording = {
  general: 'Failed to create project',
  codes: {
    PROJECT_ALREADY_EXISTS: 'This project is already listed, under this name or another spelling of it.',
    INVALID_CATEGORY_IDS: 'The categories could not be read. Choose them again.',
    FILE_TOO_LARGE: 'The image is too large: 5 MB at most.',
    TOO_MANY_FILES: 'A project takes one logo file and one banner file, no more.',
    INVALID_FILE_TYPE: 'The image must be a JPG, PNG, GIF or WebP file.',
    MALICIOUS_FILE: 'This file is not a valid image. Choose another one.',
    UPLOAD_ERROR: 'The image could not be read. Choose another one.',
  },
  fields: {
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
  },
};

const CATEGORY: Wording = {
  general: 'Failed to create category',
  codes: { CATEGORY_ALREADY_EXISTS: 'A category with this name already exists.' },
  fields: { name: 'Name', description: 'Description' },
};

/** A sentence written for a person, as opposed to the output of a validator ("Invalid input: expected string, received undefined"). */
const isPlain = (message: unknown): message is string =>
  typeof message === 'string' && message.length > 0 && message.length <= 160 && !/[{}[\]"]|^Invalid (input|string)|expected .*received/i.test(message);

/** One sentence per refused field: the reason the back gives, or the name of the field when that reason is not one to show. */
function fieldReasons(details: unknown, fields: Wording['fields']): string[] {
  if (!Array.isArray(details)) return [];
  const reasons = new Map<string, string>();
  for (const detail of details as Array<{ path?: unknown; message?: unknown } | null>) {
    const key = String(detail?.path ?? '').split('.').find((part) => Object.hasOwn(fields, part));
    if (!key || reasons.has(key)) continue;
    reasons.set(key, isPlain(detail?.message) ? `${detail.message.replace(/\.$/, '')}.` : `${fields[key]}: this value is not accepted.`);
  }
  return [...reasons.values()];
}

/** Why it was not created, in words for the person who filled the form. Anything but a refusal (400) keeps the general message. */
function reasonOf(error: unknown, { general, codes, fields }: Wording): string {
  const response = (error as Partial<StandardError> | null)?.response;
  if (response?.status !== 400) return general;
  const { code, details } = (response.data ?? {}) as { code?: unknown; details?: unknown };
  if (typeof code === 'string' && Object.hasOwn(codes, code)) return codes[code];
  return fieldReasons(details, fields).join(' ') || general;
}

export const creationFailure = (error: unknown) => reasonOf(error, PROJECT);
export const categoryFailure = (error: unknown) => reasonOf(error, CATEGORY);

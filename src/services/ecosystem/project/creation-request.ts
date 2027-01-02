import type { CreateProjectInput } from './types';

/** The text fields of the form, each empty when not filled. */
export type ProjectFields = Record<'title' | 'desc' | 'logo' | 'banner' | 'twitter' | 'discord' | 'telegram' | 'website' | 'token', string> & { categoryIds: number[] };

/** What the form holds, as one project: for each image, the chosen file or else its link. */
export function creationInput(fields: ProjectFields, files: { logo: File | null; banner: File | null }): CreateProjectInput {
  const filled = (value: string) => value.trim() || undefined;
  return {
    title: fields.title,
    desc: fields.desc.trim(),
    logo: files.logo ?? fields.logo.trim(),
    banner: files.banner ?? filled(fields.banner),
    twitter: filled(fields.twitter),
    discord: filled(fields.discord),
    telegram: filled(fields.telegram),
    website: filled(fields.website),
    token: filled(fields.token),
    categoryIds: fields.categoryIds.length > 0 ? fields.categoryIds : undefined,
  };
}

/**
 * The request that creates it. As soon as one image is a file, all goes through the upload route, the link of the other
 * image included: it takes either for each. Every field given is sent, whatever its name: none is left out silently.
 */
export function creationRequest(data: CreateProjectInput): { path: '/project'; body: CreateProjectInput } | { path: '/project/with-upload'; body: FormData } {
  if (!(data.logo instanceof File) && !(data.banner instanceof File)) return { path: '/project', body: data };
  const body = new FormData();
  for (const [name, value] of Object.entries(data) as Array<[string, string | File | number[] | undefined]>) {
    if (value === undefined) continue;
    body.append(name, Array.isArray(value) ? JSON.stringify(value) : value);
  }
  return { path: '/project/with-upload', body };
}

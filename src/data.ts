import { validateSiteData } from './lib/validate';
import type { SiteData } from './types';

export async function loadSiteData(): Promise<SiteData> {
  const url = `${import.meta.env.BASE_URL}data/site-data.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load site data: ${res.status}`);
  }
  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    throw new Error('site-data.json failed to parse: content is not valid JSON');
  }
  const result = validateSiteData(raw);
  if (!result.ok) {
    throw new Error(`site-data.json invalid: ${result.violations.join('; ')}`);
  }
  return result.data;
}
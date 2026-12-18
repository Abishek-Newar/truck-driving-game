import type { SiteId } from '../world/map/mapData';

/** What a site offers when you stop on its pad. Data: add services here, not in code. */
export type ServiceKind = 'fuel' | 'repair' | 'garage';

export const siteServices: Partial<Record<SiteId, readonly ServiceKind[]>> = {
  home: ['fuel', 'repair', 'garage'],
  fuel: ['fuel', 'repair'],
};

export function servicesAt(site: SiteId | null): readonly ServiceKind[] {
  return (site && siteServices[site]) || [];
}

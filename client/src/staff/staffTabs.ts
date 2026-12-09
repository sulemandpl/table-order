// The staff tab bar's tabs (C15 StaffTabs): each file under client/src/screens/staff/tabs/ default-exports
// { label, path, order, Screen }; the bar lists them by order, and a tab appears once its file exists. U5 provides
// Kitchen; U6 adds Specials; U9 adds Sales and Ratings.
import type { ComponentType } from 'react';

export interface StaffTab {
  label: string;
  /** The page's path, for example "/staff" or "/staff/specials". */
  path: string;
  order: number;
  Screen: ComponentType<{ tableId?: number }>;
}

function isTab(value: unknown): value is StaffTab {
  if (!value || typeof value !== 'object') return false;
  const tab = value as Partial<StaffTab>;
  return typeof tab.label === 'string' && typeof tab.path === 'string' && tab.path.startsWith('/staff') && typeof tab.order === 'number' && Boolean(tab.Screen);
}

/** The tabs from a glob result, by order then label; a file without a readable tab is logged and left out. */
export function tabsFrom(modules: Record<string, { default?: unknown }>): StaffTab[] {
  const tabs: StaffTab[] = [];
  for (const [file, module] of Object.entries(modules)) {
    if (isTab(module.default)) tabs.push(module.default);
    else console.error(`${file} does not export a staff tab ({ label, path, order, Screen }).`);
  }
  return tabs.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

/** The tab a page belongs to: the longest tab path the page's path starts with ("/staff/tables/3" is Kitchen's). */
export function currentTab(tabs: StaffTab[], pathname: string): StaffTab | null {
  let best: StaffTab | null = null;
  for (const tab of tabs) {
    const inside = pathname === tab.path || pathname.startsWith(tab.path.endsWith('/') ? tab.path : `${tab.path}/`);
    if (inside && (!best || tab.path.length > best.path.length)) best = tab;
  }
  return best;
}

let cached: StaffTab[] | null = null;

/** Every tab file of this build, found by Vite. */
export function staffTabs(): StaffTab[] {
  cached ??= tabsFrom(import.meta.glob<{ default?: unknown }>('../screens/staff/tabs/*.ts', { eager: true }));
  return cached;
}

import type { Permission } from './access';
import { covers, menuFor, pages, type IconName } from './pages';
import { appPath } from './paths';

export type NavItem = { href: string; label: string; icon?: IconName };

const item = (p: { path: string; label: string; menu?: IconName }): NavItem => ({
	href: appPath(p.path),
	label: p.label,
	icon: p.menu
});

/** The signed-in menu, limited to what this person may see. Pages are listed in pages.ts. */
export const appNav = (granted: readonly Permission[]): NavItem[] => menuFor(granted).map(item);

export const publicNav: NavItem[] = pages.filter((p) => p.audience === 'signedOut').map(item);

export const isActive = covers;

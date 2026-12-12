/**
 * Who can see what. This is the ONLY file that decides it.
 *
 * Today every signed-in person is the owner and can see everything. When IAM sends
 * a role or a list of permissions, put them on `Owner` and nothing else changes.
 * Anything unknown is refused.
 */
import type { Owner } from './auth/types';

export const PERMISSIONS = [
	'shops.view',
	'shops.manage',
	'products.view',
	'products.edit',
	'money.view', // cost, stock value and profit
	'messages.send',
	'account.manage'
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** Starting points for later staff accounts. Change them when IAM decides the real ones. */
export const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
	owner: PERMISSIONS,
	manager: ['shops.view', 'products.view', 'messages.send'],
	cashier: ['products.view']
};

export function permissionsOf(person: Owner | null): Permission[] {
	if (!person) return [];
	// An explicit list from IAM wins, even when it is empty.
	if (person.permissions) return PERMISSIONS.filter((p) => person.permissions!.includes(p));
	return [...(ROLE_PERMISSIONS[person.role ?? 'owner'] ?? [])];
}

export const can = (person: Owner | null, permission: Permission): boolean =>
	permissionsOf(person).includes(permission);

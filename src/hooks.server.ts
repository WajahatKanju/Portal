import { attachOwner, guardRequest, markPrivate } from './lib/auth/hooks';
import { getEdgeUrl } from './lib/iam/runtime';

type AuthEvent = { request: Request; locals: App.Locals; url: URL };

/** SvelteKit's `handle` hook, typed structurally so it does not depend on the Handle type export. */
export async function handle<E extends AuthEvent>({
	event,
	resolve
}: {
	event: E;
	resolve: (event: E) => Response | Promise<Response>;
}) {
	await attachOwner(event, getEdgeUrl());

	const redirect = guardRequest(event);
	if (redirect) return redirect;

	return markPrivate(event.url.pathname, await resolve(event));
}

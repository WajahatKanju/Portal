// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			owner: import('./lib/auth/types').Owner | null;
			/** IAM did not answer. The visitor may well be signed in, so do not send them to the login page. */
			authUnavailable?: boolean;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};

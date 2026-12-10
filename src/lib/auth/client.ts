/**
 * Shapes shared by the phone step. The sign-in calls themselves live in
 * src/lib/iam/client.ts, which talks to IAM through the edge.
 */

export interface Failure {
	code: string;
	message: string;
}

export interface Sent {
	phone: string;
	maskedPhone: string;
	resendInSec: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; failure: Failure };

/** What the phone step needs from its caller: "accept this number or tell me why not". */
export interface AuthApi {
	sendCode(phone: string): Promise<Result<Sent>>;
}

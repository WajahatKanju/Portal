/** The signed-in owner, as IAM reports it for this request. Nothing here is stored by the portal. */
export interface Owner {
	tenantId: string;
	/** IAM's assurance level for the session, e.g. "password" or "mfa". */
	assurance: string;
}

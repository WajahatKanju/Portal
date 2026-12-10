/** The signed-in owner, as IAM reports it for this request. Nothing here is stored by the portal. */
export interface Owner {
	tenantId: string;
	/** IAM's assurance level for the session, e.g. "password" or "mfa". */
	assurance: string;
	/** The account still has to verify an email before full owner access. */
	emailVerificationRequired?: boolean;
	/** Only owner accounts can create a recovery code. */
	accountRecoveryEnabled?: boolean;
}

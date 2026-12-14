import { createAuthClient } from "better-auth/client";
import { inferAdditionalFields, twoFactorClient } from "better-auth/client/plugins";
import type { Auth } from "#lib/server/auth";

export const client = createAuthClient({
	plugins: [
		inferAdditionalFields<Auth>(),
		twoFactorClient({
			onTwoFactorRedirect: () => {
				window.prompt("Enter your 2FA code", "");
			}
		})
	]
});

export type SessionUser = NonNullable<(typeof client)["$Infer"]["Session"]["user"]>;

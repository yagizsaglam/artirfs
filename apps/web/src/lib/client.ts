import { createAuthClient } from "better-auth/client";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "#lib/server/auth";

export const client = createAuthClient({
	plugins: [inferAdditionalFields<Auth>()]
});

export type SessionUser = NonNullable<(typeof client)["$Infer"]["Session"]["user"]>;

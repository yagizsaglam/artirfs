import type { LayoutServerLoad } from "./$types";
import { loadPublicHomeDesign, loadUserDesign } from "#lib/server/design";

type ExtraUser = {
	username?: string | null;
	displayName?: string | null;
	role?: string | null;
};

export const load: LayoutServerLoad = async ({ locals }) => {
	const raw = locals.user as (typeof locals.user & ExtraUser) | null;
	const user = raw
		? {
				id: raw.id,
				name: raw.name,
				username: raw.username ?? null,
				displayName: raw.displayName ?? null,
				role: raw.role ?? "user"
			}
		: null;
	const [userDesign, publicHome] = await Promise.all([
		user ? loadUserDesign(user.id) : Promise.resolve(null),
		loadPublicHomeDesign()
	]);
	return { artirfsUser: user, userDesign, publicHome };
};

import { json } from "@sveltejs/kit";
import { loadPublicHomeDesign } from "#lib/server/design";

export const GET = async () => {
	const design = await loadPublicHomeDesign();
	return json(
		{ id: design.id, version: design.version, spec: design.spec, updatedBy: design.updatedBy, reason: design.reason },
		{ headers: { "Cache-Control": "no-store" } }
	);
};

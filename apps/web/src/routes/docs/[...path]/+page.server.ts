import { error } from "@sveltejs/kit";
import { readDoc } from "#lib/server/docs";

export const load = async ({ params }) => {
	const doc = readDoc(params.path ?? "");
	if (!doc) throw error(404, "document not found");
	return doc;
};

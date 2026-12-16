import { listDocs } from "#lib/server/docs";

export const load = async () => {
	const files = listDocs();
	const groups: Record<string, string[]> = {};
	for (const file of files) {
		const top = file.includes("/") ? file.split("/")[0] : "main";
		(groups[top] ??= []).push(file);
	}
	return { groups };
};

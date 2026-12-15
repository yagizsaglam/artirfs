import { json } from "@sveltejs/kit";

export const GET = async () => {
	return json({
		ok: true,
		node: process.env.ARTIRFS_NODE_NAME ?? "artirfs",
		time: new Date().toISOString()
	});
};

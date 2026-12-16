import { json } from "@sveltejs/kit";
import { isFirstCircle } from "#lib/server/security";

export const GET = async () => {
	return json(
		{
			firstCircle: isFirstCircle(),
			teacherModel: "deepseek-flash",
			teacherModelLabel: "DeepSeek V4.1 Flash"
		},
		{ headers: { "Cache-Control": "no-store" } }
	);
};

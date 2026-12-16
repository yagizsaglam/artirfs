export interface Recommendation {
	id: string;
	title: string;
	pitch: string;
	href: string;
	note: string;
}

export const RECOMMENDATIONS: Recommendation[] = [
	{
		id: "paper-1",
		title: "paper",
		pitch: "a quiet A4 page for writing — the manifesto opens ready, and every edit stays in your browser.",
		href: "/paper",
		note: "built and reviewed by the teacher · approved by the creator · free · revert anytime"
	}
];

export function passwordStrength(pw: string): { label: string; score: number } {
	let score = 0;
	if (pw.length >= 14) score++;
	if (pw.length >= 20) score++;
	if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
	if (/\d/.test(pw)) score++;
	if (/[^a-zA-Z0-9]/.test(pw)) score++;
	const label = ["very weak", "weak", "ok", "good", "strong"][Math.min(score, 4)];
	return { label, score: Math.min(score, 4) };
}

export interface OllamaChatOptions {
	url?: string;
	model?: string;
	timeoutMs?: number;
}

export async function ollamaChat(
	messages: { role: string; content: string }[],
	opts: OllamaChatOptions = {}
): Promise<string | null> {
	const url = opts.url ?? process.env.OLLAMA_URL ?? "http://localhost:11434";
	const model = opts.model ?? process.env.OLLAMA_MODEL ?? "qwen3:14b";
	const timeoutMs = opts.timeoutMs ?? 600_000;

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch(`${url.replace(/\/+$/, "")}/api/chat`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				model,
				messages,
				stream: false,
				think: false,
				options: { temperature: 0.3, num_predict: 1024 }
			}),
			signal: controller.signal
		});
		if (!res.ok) return null;
		const data = await res.json();
		return data?.message?.content ?? null;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

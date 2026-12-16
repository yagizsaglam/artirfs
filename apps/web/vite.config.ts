import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => {
	const envDir = fileURLToPath(new URL('.', import.meta.url));
	const fileEnv = loadEnv(mode, envDir, '');
	for (const [key, value] of Object.entries(fileEnv)) {
		if (process.env[key] === undefined) process.env[key] = value;
	}
	return {
		plugins: [
			sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter(),
			csp: {
				mode: 'nonce',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'wasm-unsafe-eval', 'https://challenges.cloudflare.com'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'connect-src': [
						'self',
						'https://api.deepseek.com',
						'https://api.pwnedpasswords.com',
						'https://challenges.cloudflare.com'
					],
					'frame-src': ['https://challenges.cloudflare.com'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['self', 'http://127.0.0.1:8787', 'http://localhost:8787']
				}
			}
			})
		]
	};
});

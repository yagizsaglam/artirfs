import Foundation

struct DeepSeekClient {
	static let defaultModel = "deepseek-chat"
	static let endpoint = URL(string: "https://api.deepseek.com/chat/completions")!

	let apiKey: String
	let model: String

	private struct ChatRequest: Encodable {
		let model: String
		let messages: [[String: String]]
		let stream: Bool
	}

	private struct ChatResponse: Decodable {
		struct Choice: Decodable {
			struct Message: Decodable {
				let content: String?
			}
			let message: Message
		}
		let choices: [Choice]
	}

	func send(messages: [[String: String]]) async throws -> String {
		var request = URLRequest(url: Self.endpoint)
		request.httpMethod = "POST"
		request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
		request.setValue("application/json", forHTTPHeaderField: "Content-Type")
		request.timeoutInterval = 180
		request.httpBody = try JSONEncoder().encode(
			ChatRequest(model: model, messages: messages, stream: false)
		)

		let (data, response) = try await URLSession.shared.data(for: request)
		let status = (response as? HTTPURLResponse)?.statusCode
		guard let status, (200..<300).contains(status) else {
			let body = String(data: data, encoding: .utf8) ?? ""
			throw APIError.server(status: status, body: body)
		}

		let decoded = try JSONDecoder().decode(ChatResponse.self, from: data)
		guard let content = decoded.choices.first?.message.content, !content.isEmpty else {
			throw APIError.emptyResponse
		}
		return content
	}

	enum APIError: LocalizedError {
		case server(status: Int?, body: String)
		case emptyResponse

		var errorDescription: String? {
			switch self {
			case .server(let status, let body):
				return "DeepSeek error \(status ?? 0): \(String(body.prefix(200)))"
			case .emptyResponse:
				return "Empty response from DeepSeek"
			}
		}
	}
}

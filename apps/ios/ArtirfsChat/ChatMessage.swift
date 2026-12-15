import Foundation

enum Role: String, Codable {
	case system
	case user
	case assistant
}

struct ChatMessage: Identifiable, Equatable {
	let id = UUID()
	let role: Role
	var content: String
}

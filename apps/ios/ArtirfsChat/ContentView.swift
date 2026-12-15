import SwiftUI
import Observation

@MainActor
@Observable
final class ChatStore {
	var messages: [ChatMessage] = []
	var input = ""
	var isSending = false
	var errorMessage: String?
	var apiKey = ""
	var model = DeepSeekClient.defaultModel
	var showSettings = false

	init() {
		apiKey = KeychainHelper.load() ?? ""
	}

	func send() async {
		let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
		guard !text.isEmpty else { return }
		guard !apiKey.isEmpty else {
			showSettings = true
			errorMessage = "add your DeepSeek API key first — it stays in the device Keychain"
			return
		}
		messages.append(ChatMessage(role: .user, content: text))
		input = ""
		isSending = true
		errorMessage = nil
		defer { isSending = false }
		do {
			let payload = messages.map { ["role": $0.role.rawValue, "content": $0.content] }
			let client = DeepSeekClient(apiKey: apiKey, model: model)
			let reply = try await client.send(messages: payload)
			messages.append(ChatMessage(role: .assistant, content: reply))
		} catch {
			errorMessage = error.localizedDescription
		}
	}
}

struct ContentView: View {
	@State private var store = ChatStore()

	var body: some View {
		NavigationStack {
			ScrollViewReader { proxy in
				ScrollView {
					LazyVStack(alignment: .leading, spacing: 12) {
						ForEach(store.messages) { message in
							MessageBubble(message: message)
								.id(message.id)
						}
					}
					.padding()
				}
				.onChange(of: store.messages.count) {
					if let last = store.messages.last {
						withAnimation { proxy.scrollTo(last.id, anchor: .bottom) }
					}
				}
				.safeAreaInset(edge: .bottom) {
					inputBar(proxy: proxy)
				}
			}
			.navigationTitle("artirfs")
			.toolbar {
				ToolbarItem(placement: .topBarTrailing) {
					Button {
						store.showSettings = true
					} label: {
						Image(systemName: "gearshape")
					}
				}
			}
			.sheet(isPresented: $store.showSettings) {
				SettingsView(store: store)
			}
		}
	}

	@ViewBuilder
	private func inputBar(proxy: ScrollViewProxy) -> some View {
		VStack(spacing: 8) {
			if let error = store.errorMessage {
				Text(error)
					.font(.footnote)
					.foregroundStyle(.red)
					.frame(maxWidth: .infinity, alignment: .leading)
			}
			HStack {
				TextField("message", text: $store.input, axis: .vertical)
					.textFieldStyle(.roundedBorder)
					.lineLimit(1...5)
					.submitLabel(.send)
					.onSubmit {
						Task { await store.send() }
					}
				Button {
					Task { await store.send() }
				} label: {
					if store.isSending {
						ProgressView()
					} else {
						Image(systemName: "arrow.up.circle.fill")
							.font(.title2)
					}
				}
				.disabled(store.isSending || store.input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
			}
		}
		.padding(.horizontal)
		.padding(.bottom, 8)
		.background(.bar)
	}
}

struct MessageBubble: View {
	let message: ChatMessage

	var body: some View {
		HStack {
			if message.role == .user { Spacer(minLength: 48) }
			Text(message.content)
				.textSelection(.enabled)
				.padding(.horizontal, 14)
				.padding(.vertical, 10)
				.background(message.role == .user ? Color.accentColor : Color(.secondarySystemBackground))
				.foregroundStyle(message.role == .user ? Color.white : Color.primary)
				.clipShape(RoundedRectangle(cornerRadius: 16))
			if message.role == .assistant { Spacer(minLength: 48) }
		}
	}
}

struct SettingsView: View {
	@Bindable var store: ChatStore
	@Environment(\.dismiss) private var dismiss
	@State private var keyInput = ""
	@State private var savedMessage = ""

	var body: some View {
		NavigationStack {
			Form {
				Section {
					SecureField("DeepSeek API key", text: $keyInput)
						.autocorrectionDisabled()
						.textInputAutocapitalization(.never)
					TextField("model", text: $store.model)
						.autocorrectionDisabled()
						.textInputAutocapitalization(.never)
				} header: {
					Text("api")
				} footer: {
					Text("The key is stored only in this device's Keychain. It never leaves your phone except when calling api.deepseek.com.")
				}

				if !savedMessage.isEmpty {
					Section {
						Text(savedMessage)
							.font(.footnote)
							.foregroundStyle(.secondary)
					}
				}

				Section {
					Button("save key") {
						do {
							try KeychainHelper.save(keyInput)
							store.apiKey = keyInput
							keyInput = ""
							savedMessage = "saved to Keychain"
						} catch {
							savedMessage = "failed to save: \(error.localizedDescription)"
						}
					}
					.disabled(keyInput.isEmpty)

					Button("delete saved key", role: .destructive) {
						KeychainHelper.delete()
						store.apiKey = ""
						keyInput = ""
						savedMessage = "key deleted"
					}
				}
			}
			.navigationTitle("settings")
			.navigationBarTitleDisplayMode(.inline)
			.toolbar {
				ToolbarItem(placement: .confirmationAction) {
					Button("done") { dismiss() }
				}
			}
			.onAppear {
				if keyInput.isEmpty && !store.apiKey.isEmpty {
					keyInput = store.apiKey
				}
			}
		}
	}
}

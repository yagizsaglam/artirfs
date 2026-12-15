# artirfs for iPhone

*Built with DeepSeek with Yagiz*

An iOS chat app that talks to the DeepSeek API directly from the phone — no PC needed. This is the teacher connection for Level 0, later replaceable by artirfs itself (R12, R19).

## What it is

- SwiftUI app (iOS 18+), project in `ArtirfsChat.xcodeproj`
- Sends OpenAI-compatible requests to `https://api.deepseek.com/chat/completions`
- Model is editable in settings (default: `deepseek-chat`)
- Chat history lives in memory only — nothing is stored or logged (R5)

## Security (R15, R13)

- The API key is stored only in the device **Keychain** (`kSecAttrAccessibleWhenUnlockedThisDeviceOnly`) — never in UserDefaults, never in the app bundle, never in this repo.
- The key is only ever sent to `api.deepseek.com` over HTTPS.
- Delete the key anytime from settings.

## Run on your phone

1. Open `apps/ios/ArtirfsChat.xcodeproj` in Xcode.
2. Select your Apple ID as the signing team (Signing & Capabilities).
3. Plug in your iPhone, pick it as the run destination, press Run.
   - Free Apple IDs work — the app re-signs every 7 days.
4. First launch: tap the gear icon and paste your DeepSeek API key (from platform.deepseek.com). You can reuse the same key you use on the Mac.

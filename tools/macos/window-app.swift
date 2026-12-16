import Cocoa
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
	private struct Tab {
		let title: String
		let url: URL
	}

	private var window: NSWindow!
	private var webView: WKWebView!
	private var keepOnTopItem: NSMenuItem?
	private var isFloating = false
	private var tabs: [Tab] = []
	private var selectedTab = 0
	private var tabButtons: [NSButton] = []

	private var info: [String: Any] { Bundle.main.infoDictionary ?? [:] }
	private var title: String { info["ArtirfsTitle"] as? String ?? "artirfs" }

	private var homeURL: URL {
		if let raw = ProcessInfo.processInfo.environment["ARTIRFS_URL"], let url = URL(string: raw) {
			return url
		}
		if !tabs.isEmpty, selectedTab >= 0, selectedTab < tabs.count {
			return tabs[selectedTab].url
		}
		let raw = info["ArtirfsURL"] as? String ?? "https://artirfs.com"
		return URL(string: raw)!
	}

	private func number(_ key: String, _ fallback: Double) -> Double {
		(info[key] as? NSNumber)?.doubleValue ?? fallback
	}

	func applicationDidFinishLaunching(_ notification: Notification) {
		loadTabs()
		isFloating = (info["ArtirfsFloating"] as? NSNumber)?.boolValue ?? false
		buildMenu()
		buildWindow()
		webView.load(URLRequest(url: homeURL))
		NSApp.activate(ignoringOtherApps: true)
	}

	func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
		true
	}

	private func loadTabs() {
		guard let rawTabs = info["ArtirfsTabs"] as? [[String: Any]] else {
			tabs = []
			return
		}
		tabs = rawTabs.compactMap { entry in
			guard
				let title = entry["title"] as? String,
				let urlString = entry["url"] as? String,
				let url = URL(string: urlString)
			else { return nil }
			return Tab(title: title, url: url)
		}
		if let rawInitial = info["ArtirfsURL"] as? String, let initial = URL(string: rawInitial) {
			if let idx = tabs.firstIndex(where: { $0.url == initial }) {
				selectedTab = idx
			}
		}
	}

	private func buildWindow() {
		let config = WKWebViewConfiguration()
		config.websiteDataStore = .default()

		let bridge = """
		(function () {
			if (!location.search.includes('app=1')) return;
			window.print = function () {
				window.webkit.messageHandlers.artirfs.postMessage({ action: 'print' });
			};
		})();
		"""
		config.userContentController.addUserScript(
			WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true)
		)
		config.userContentController.add(self, name: "artirfs")

		let web = WKWebView(frame: .zero, configuration: config)
		web.navigationDelegate = self
		web.uiDelegate = self
		web.allowsBackForwardNavigationGestures = false
		web.underPageBackgroundColor = background()
		web.translatesAutoresizingMaskIntoConstraints = false
		webView = web

		let baseWidth = number("ArtirfsWidth", 900)
		let baseHeight = number("ArtirfsHeight", 700)
		var width = baseWidth
		var height = baseHeight
		if let visible = NSScreen.main?.visibleFrame {
			width = min(width, visible.width - 40)
			height = min(height, visible.height - 20)
		}
		let tabbed = !tabs.isEmpty
		var styleMask: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]
		if !tabbed { styleMask.insert(.fullSizeContentView) }
		let win = NSWindow(
			contentRect: NSRect(x: 0, y: 0, width: width, height: height),
			styleMask: styleMask,
			backing: .buffered,
			defer: false
		)
		win.title = title
		win.titleVisibility = .hidden
		win.titlebarAppearsTransparent = true
		win.isMovableByWindowBackground = true
		win.level = isFloating ? .floating : .normal
		win.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
		win.minSize = NSSize(
			width: number("ArtirfsMinWidth", 380),
			height: number("ArtirfsMinHeight", 420)
		)
		win.appearance = NSAppearance(named: .aqua)
		win.backgroundColor = background()

		let container = NSView()
		win.contentView = container
		container.addSubview(web)

		if tabbed {
			let tabBar = NSVisualEffectView()
			tabBar.material = .headerView
			tabBar.blendingMode = .withinWindow
			tabBar.state = .active
			tabBar.translatesAutoresizingMaskIntoConstraints = false
			container.addSubview(tabBar)

			let stack = NSStackView()
			stack.orientation = .horizontal
			stack.spacing = 6
			stack.alignment = .centerY
			stack.translatesAutoresizingMaskIntoConstraints = false
			tabBar.addSubview(stack)

			for (index, tab) in tabs.enumerated() {
				let button = NSButton(title: tab.title, target: self, action: #selector(selectTab(_:)))
				button.bezelStyle = .recessed
				button.setButtonType(.toggle)
				button.tag = index
				button.state = index == selectedTab ? .on : .off
				button.controlSize = .small
				button.font = NSFont.systemFont(ofSize: 12, weight: .medium)
				tabButtons.append(button)
				stack.addArrangedSubview(button)
			}

			NSLayoutConstraint.activate([
				tabBar.topAnchor.constraint(equalTo: container.topAnchor),
				tabBar.leadingAnchor.constraint(equalTo: container.leadingAnchor),
				tabBar.trailingAnchor.constraint(equalTo: container.trailingAnchor),
				tabBar.heightAnchor.constraint(equalToConstant: 38),
				stack.leadingAnchor.constraint(equalTo: tabBar.leadingAnchor, constant: 12),
				stack.centerYAnchor.constraint(equalTo: tabBar.centerYAnchor),
				web.topAnchor.constraint(equalTo: tabBar.bottomAnchor),
				web.leadingAnchor.constraint(equalTo: container.leadingAnchor),
				web.trailingAnchor.constraint(equalTo: container.trailingAnchor),
				web.bottomAnchor.constraint(equalTo: container.bottomAnchor)
			])
		} else {
			NSLayoutConstraint.activate([
				web.topAnchor.constraint(equalTo: container.topAnchor),
				web.leadingAnchor.constraint(equalTo: container.leadingAnchor),
				web.trailingAnchor.constraint(equalTo: container.trailingAnchor),
				web.bottomAnchor.constraint(equalTo: container.bottomAnchor)
			])
		}

		win.center()
		win.makeKeyAndOrderFront(nil)
		window = win
	}

	private func background() -> NSColor {
		guard
			let hex = (info["ArtirfsBackground"] as? String)?.trimmingCharacters(in: CharacterSet(charactersIn: "#")),
			hex.count == 6,
			let value = UInt32(hex, radix: 16)
		else {
			return NSColor(calibratedRed: 0.914, green: 0.902, blue: 0.874, alpha: 1)
		}
		return NSColor(
			calibratedRed: CGFloat((value >> 16) & 0xff) / 255,
			green: CGFloat((value >> 8) & 0xff) / 255,
			blue: CGFloat(value & 0xff) / 255,
			alpha: 1
		)
	}

	private func buildMenu() {
		let main = NSMenu()

		let appItem = NSMenuItem(title: title, action: nil, keyEquivalent: "")
		main.addItem(appItem)
		let appMenu = NSMenu(title: title)
		appMenu.addItem(
			withTitle: "About \(title)",
			action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)),
			keyEquivalent: ""
		)
		appMenu.addItem(.separator())
		appMenu.addItem(
			withTitle: "Hide \(title)",
			action: #selector(NSApplication.hide(_:)),
			keyEquivalent: "h"
		)
		appMenu.addItem(
			withTitle: "Quit \(title)",
			action: #selector(NSApplication.terminate(_:)),
			keyEquivalent: "q"
		)
		appItem.submenu = appMenu

		let fileItem = NSMenuItem(title: "File", action: nil, keyEquivalent: "")
		main.addItem(fileItem)
		let file = NSMenu(title: "File")
		let printItem = file.addItem(withTitle: "Print…", action: #selector(printCurrentPage), keyEquivalent: "p")
		printItem.target = self
		fileItem.submenu = file

		let editItem = NSMenuItem(title: "Edit", action: nil, keyEquivalent: "")
		main.addItem(editItem)
		let edit = NSMenu(title: "Edit")
		edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
		edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
		edit.addItem(.separator())
		edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
		edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
		edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
		edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
		editItem.submenu = edit

		let viewItem = NSMenuItem(title: "View", action: nil, keyEquivalent: "")
		main.addItem(viewItem)
		let view = NSMenu(title: "View")
		let reload = view.addItem(withTitle: "Reload", action: #selector(reloadPage), keyEquivalent: "r")
		reload.target = self
		let top = view.addItem(withTitle: "Keep on Top", action: #selector(toggleTop), keyEquivalent: "t")
		top.target = self
		top.state = isFloating ? .on : .off
		keepOnTopItem = top
		viewItem.submenu = view

		NSApp.mainMenu = main
	}

	@objc private func selectTab(_ sender: NSButton) {
		guard sender.tag >= 0, sender.tag < tabs.count else { return }
		selectedTab = sender.tag
		for (index, button) in tabButtons.enumerated() {
			button.state = index == selectedTab ? .on : .off
		}
		webView?.load(URLRequest(url: homeURL))
	}

	@objc private func reloadPage() {
		webView?.load(URLRequest(url: homeURL))
	}

	@objc private func toggleTop() {
		isFloating.toggle()
		window.level = isFloating ? .floating : .normal
		keepOnTopItem?.state = isFloating ? .on : .off
	}

	@objc private func printCurrentPage() {
		guard let webView else { return }
		let printInfo = NSPrintInfo.shared.copy() as! NSPrintInfo
		printInfo.paperSize = NSSize(width: 595.28, height: 841.89)
		printInfo.orientation = .portrait
		printInfo.topMargin = 0
		printInfo.bottomMargin = 0
		printInfo.leftMargin = 0
		printInfo.rightMargin = 0
		let operation = webView.printOperation(with: printInfo)
		operation.showsPrintPanel = true
		operation.showsProgressPanel = true
		operation.run()
	}

	func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
		guard
			let body = message.body as? [String: Any],
			let action = body["action"] as? String
		else { return }
		if action == "print" {
			printCurrentPage()
		}
	}

	func webView(
		_ webView: WKWebView,
		didFailProvisionalNavigation navigation: WKNavigation!,
		withError error: Error
	) {
		showOffline()
	}

	func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
		showOffline()
	}

	func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
		webView.reload()
	}

	private func showOffline() {
		let url = homeURL.absoluteString
		let name = title
		let html = """
		<!doctype html>
		<html>
		<head>
		<meta charset="utf-8">
		<style>
		html, body { height: 100%; margin: 0; }
		body {
			display: grid; place-items: center; text-align: center;
			background: #e9e6df; color: #111;
			font: 14px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif;
		}
		.box { max-width: 340px; padding: 24px; }
		h1 { margin: 0 0 8px; font-size: 20px; font-weight: 600; }
		p { margin: 0 0 16px; line-height: 1.5; color: #555; }
		code {
			display: inline-block; padding: 6px 8px; border-radius: 6px;
			background: #fff; font: 12px ui-monospace, Menlo, monospace;
		}
		button {
			display: block; margin: 18px auto 0; padding: 9px 18px;
			border: 0; border-radius: 999px; background: #111; color: #fff;
			font: inherit; cursor: pointer;
		}
		</style>
		</head>
		<body>
		<div class="box">
			<h1>\(name) could not connect.</h1>
			<p>Check your connection — or if developing locally, start the artirfs web server:</p>
			<code>pnpm -C apps/web dev</code>
			<button onclick="location.href='\(url)'">try again</button>
		</div>
		</body>
		</html>
		"""
		webView.loadHTMLString(html, baseURL: nil)
	}
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()

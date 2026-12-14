// SPDX-License-Identifier: GPL-3.0-or-later
import SwiftUI
import WebKit

@main
struct NexusCord: App {
    var body: some Scene { WindowGroup { Home() } }
}

@MainActor
final class Client: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate {
    let web = WKWebView()
    @Published var failed = false
    @Published var busy = true
    @Published var outside: URL?
    let start = URL(string: "https://discord.com/channels/@me")!
    private let script = try! String(contentsOf: Bundle.main.url(forResource:"mobile", withExtension:"js")!, encoding:.utf8)
    private let css = try! String(contentsOf: Bundle.main.url(forResource:"navigation", withExtension:"css")!, encoding:.utf8)

    override init() {
        super.init()
        web.configuration.defaultWebpagePreferences.preferredContentMode = .desktop
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.underPageBackgroundColor = .black
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.load(URLRequest(url:start))
    }

    func refresh() {
        failed = false
        if web.url == nil { web.load(URLRequest(url:start)) } else { web.reload() }
    }

    func apply() {
        let defaults = UserDefaults.standard
        web.callAsyncJavaScript(script, arguments:[
            "css":css, "compact":defaults.bool(forKey:"compact"),
            "motion":defaults.bool(forKey:"motion"), "wide":defaults.bool(forKey:"wide")
        ], in:nil, in:.defaultClient, completionHandler:nil)
    }

    func navigationIsLocal(_ url: URL) -> Bool {
        url.scheme == "https" && url.host == "discord.com" && (url.port ?? 443) == 443
    }

    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.targetFrame?.isMainFrame == false || navigationIsLocal(url) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if url.scheme == "https" { outside = url }
        }
    }
    func webView(_ view: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil, let url = action.request.url, navigationIsLocal(url) {
            view.load(action.request)
        }
        return nil
    }
    func webView(_ view: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        busy = true
        failed = false
    }
    func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
        busy = false
        apply()
    }
    func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        busy = false
        if (error as NSError).code != NSURLErrorCancelled { failed = true }
    }
    func webView(_ view: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        webView(view, didFailProvisionalNavigation:navigation, withError:error)
    }
    func webViewWebContentProcessDidTerminate(_ view: WKWebView) { failed = true; busy = false }
}

struct Browser: UIViewRepresentable {
    let view: WKWebView
    func makeUIView(context: Context) -> WKWebView { view }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct Home: View {
    @StateObject private var client = Client()
    @State private var settings = false
    @State private var reset = false
    @AppStorage("compact") var compact = false
    @AppStorage("motion") var motion = false
    @AppStorage("wide") var wide = false
    let purple = Color(red:0.72, green:0.60, blue:1)
    var body: some View {
        VStack(spacing:0) {
            HStack {
                Image(uiImage: UIImage(contentsOfFile:Bundle.main.path(forResource:"fox", ofType:"png")!)!)
                    .resizable().frame(width:28,height:28).clipShape(RoundedRectangle(cornerRadius:7))
                Text("NexusCord").font(.headline)
                Spacer()
                if client.busy { ProgressView() }
                Button { client.refresh() } label: { Image(systemName:"arrow.clockwise").frame(width:44,height:44) }.accessibilityLabel("Reload")
                Button { settings = true } label: { Image(systemName:"slider.horizontal.3").frame(width:44,height:44) }.accessibilityLabel("Settings")
            }.padding(.horizontal,12)
            ZStack {
                Browser(view:client.web)
                if client.failed {
                    Color.black
                    VStack(spacing:18) {
                        Text("Couldn’t load Discord").font(.headline)
                        Button("Try again") { client.refresh() }.buttonStyle(.bordered)
                    }
                }
            }
        }
        .background(Color(red:0.07,green:0.06,blue:0.11))
        .sheet(isPresented:$settings,onDismiss:{ client.apply() }) {
            NavigationStack {
                Form {
                    Section("Reading") {
                        Toggle("Compact messages",isOn:$compact)
                        Toggle("Reduce navigation motion",isOn:$motion)
                        Toggle("Full desktop layout",isOn:$wide)
                    }
                    Section {
                        Button("Open direct messages") {
                            settings = false
                            client.web.load(URLRequest(url:client.start))
                        }
                        Button("Clear local session",role:.destructive) { reset = true }
                    } footer: {
                        Text("NexusCord for iOS · Web Lite beta\nClearing your session signs you out on this device.")
                    }
                }
                .navigationTitle("NexusCord")
                .toolbar { Button("Done") { settings = false } }
                .confirmationDialog("Remove all browsing data from NexusCord?",isPresented:$reset,titleVisibility:.visible) {
                    Button("Clear and sign out",role:.destructive) {
                        settings = false
                        client.web.stopLoading()
                        client.web.loadHTMLString("",baseURL:nil)
                        WKWebsiteDataStore.default().removeData(ofTypes:WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince:.distantPast) {
                            client.web.load(URLRequest(url:client.start))
                        }
                    }
                }
            }.presentationDetents([.medium,.large])
        }
        .alert("Open outside NexusCord?",isPresented:Binding(get:{ client.outside != nil },set:{ if !$0 {client.outside = nil} }),presenting:client.outside) { url in
            Button("Open") { UIApplication.shared.open(url) }
            Button("Cancel",role:.cancel) {}
        } message: { url in Text(url.host ?? "") }
        .preferredColorScheme(.dark).tint(purple)
    }
}

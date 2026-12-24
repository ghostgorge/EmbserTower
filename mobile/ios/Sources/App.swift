import AVFoundation
import UIKit
import WebKit

// 烬塔的 iOS 外壳：全屏 WKWebView 打开内置的单文件网页。不联网，不申请权限。
@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        app.isIdleTimerDisabled = true
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = GameController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

final class GameController: UIViewController, WKNavigationDelegate, WKURLSchemeHandler {
    private let home = URL(string: "ember://tower/index.html")! // 固定来源，存档（localStorage）跟着它走
    private lazy var web: WKWebView = {
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(self, forURLScheme: "ember")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        let v = WKWebView(frame: .zero, configuration: c)
        v.navigationDelegate = self
        v.isOpaque = false
        v.backgroundColor = UIColor(red: 0.043, green: 0.031, blue: 0.063, alpha: 1)
        v.scrollView.isScrollEnabled = false
        v.scrollView.bounces = false
        v.scrollView.contentInsetAdjustmentBehavior = .never
        v.allowsLinkPreview = false
        return v
    }()

    override func loadView() { view = web }
    override func viewDidLoad() { super.viewDidLoad(); web.load(URLRequest(url: home)) }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all } // 从屏幕边缘滑动走路时不误触系统手势

    // 系统回收了网页进程：重新打开，自动存档还在
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.load(URLRequest(url: home)) }
    func webView(_ webView: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(a.request.url?.scheme == "ember" ? .allow : .cancel) }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.path == "/index.html", let f = Bundle.main.url(forResource: "index", withExtension: "html"), let d = try? Data(contentsOf: f) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        task.didReceive(URLResponse(url: url, mimeType: "text/html", expectedContentLength: d.count, textEncodingName: "utf-8"))
        task.didReceive(d)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

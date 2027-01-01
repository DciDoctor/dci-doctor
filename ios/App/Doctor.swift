import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name:"Doctor",sessionRole:session.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene,willConnectTo session: UISceneSession,options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let root = UIWindow(windowScene:scene)
        root.rootViewController = DoctorController()
        window = root
        root.makeKeyAndVisible()
    }
    func sceneDidBecomeActive(_ scene: UIScene) {
        (window?.rootViewController as? DoctorController)?.foreground(true)
    }
    func sceneWillResignActive(_ scene: UIScene) {
        (window?.rootViewController as? DoctorController)?.foreground(false)
    }
    func sceneDidDisconnect(_ scene: UIScene) {
        (window?.rootViewController as? DoctorController)?.shutdown()
    }
}

@MainActor
final class MessageBridge: NSObject, WKScriptMessageHandlerWithReply {
    weak var owner: DoctorController?
    func userContentController(_ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage, replyHandler: @escaping @MainActor @Sendable (Any?,String?) -> Void) {
        guard let app = owner,app.trusted(message.frameInfo),
              let values = message.body as? [String:String],let action = values["action"],let data = values["data"] else {
            replyHandler(nil,"Μη έγκυρο αίτημα.");return
        }
        app.handle(action,data) { result in
            DispatchQueue.main.async {
                switch result {
                case .success(let value): replyHandler(value,nil)
                case .failure(let error): replyHandler(nil,error.localizedDescription)
                }
            }
        }
    }
}

final class DoctorController: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private let elm = ELM()
    private let history = History()
    private let catalog = Catalog()
    private let unpack = DispatchQueue(label:"doctor.catalog",qos:.userInitiated)
    private var web: WKWebView!
    private var mainURL: URL?
    private var awake = false
    private var active = true
    private var dark = true
    private var exportReply: Completion?
    private var exportFile: URL?
    override var preferredStatusBarStyle: UIStatusBarStyle { dark ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red:0.071,green:0.078,blue:0.09,alpha:1)
        let config = WKWebViewConfiguration()
        let messages = MessageBridge()
        messages.owner = self
        config.userContentController.addScriptMessageHandler(messages,contentWorld:.page,name:"dci")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        web = WKWebView(frame:.zero,configuration:config)
        web.isOpaque = false
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let guide = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([web.topAnchor.constraint(equalTo:guide.topAnchor),
            web.bottomAnchor.constraint(equalTo:guide.bottomAnchor),
            web.leadingAnchor.constraint(equalTo:guide.leadingAnchor),
            web.trailingAnchor.constraint(equalTo:guide.trailingAnchor)])
        elm.lost = { [weak self] in
            self?.web.evaluateJavaScript("window.iosDisconnected?.()",completionHandler:nil)
        }
        mainURL = Bundle.main.url(forResource:"index",withExtension:"html",subdirectory:"Web")
        loadDashboard()
    }
    private func loadDashboard() {
        guard let page = mainURL else {
            let label = UILabel(frame:view.bounds)
            label.text = "Λείπει η σελίδα της εφαρμογής."
            label.textAlignment = .center;label.textColor = .white
            view.addSubview(label);return
        }
        web.loadFileURL(page,allowingReadAccessTo:page.deletingLastPathComponent())
    }
    private func isPage(_ url: URL?) -> Bool {
        guard let url = url,let page = mainURL,url.isFileURL else { return false }
        return url.standardizedFileURL.path == page.standardizedFileURL.path
    }
    func trusted(_ frame: WKFrameInfo) -> Bool { frame.isMainFrame && isPage(frame.request.url) }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy)->Void) {
        decisionHandler(isPage(navigationAction.request.url) && navigationAction.targetFrame?.isMainFrame == true ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        shutdown();loadDashboard()
    }
    func webView(_ webView: WKWebView,runJavaScriptTextInputPanelWithPrompt prompt: String,
                 defaultText: String?,initiatedByFrame frame: WKFrameInfo,completionHandler: @escaping @MainActor @Sendable (String?)->Void) {
        guard prompt=="DciDoctor.local",trusted(frame),let payload = defaultText else { completionHandler(nil);return }
        completionHandler(try? history.perform(payload))
    }
    private func updateIdleTimer() {
        UIApplication.shared.isIdleTimerDisabled = awake && active
    }
    func foreground(_ value: Bool) {
        active = value
        updateIdleTimer()
        let name = value ? "resumeLink" : "suspendLink"
        web?.evaluateJavaScript("if(typeof \(name) === 'function') \(name)()",completionHandler:nil)
    }
    func shutdown() {
        awake = false;updateIdleTimer();elm.close();finishExport("")
    }
    func handle(_ action: String,_ data: String,reply: @escaping Completion) {
        switch action {
        case "devices": elm.scan(data,reply:reply)
        case "open": elm.open(data,reply:reply)
        case "close": elm.close();reply(.success("OK"))
        case "exchange":
            guard catalog.permits(data) else { reply(.failure(DoctorError("Μη επιτρεπτή εντολή.")));return }
            elm.exchange(data,reply:reply)
        case "block":
            guard let index = Int(data) else { reply(.failure(DoctorError("Άγνωστη εγγραφή.")));return }
            let source = catalog
            unpack.async {
                let value: Result<String,Error> = Result { try source.read(index) }
                DispatchQueue.main.async { reply(value) }
            }
        case "awake":awake = data == "1";updateIdleTimer();reply(.success("OK"))
        case "theme":
            let parts = data.components(separatedBy:"|")
            if parts.count==2,parts[0].count==7,let rgb = UInt32(parts[0].dropFirst(),radix:16) {
                dark = parts[1]=="1"
                view.backgroundColor = UIColor(red:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1)
                setNeedsStatusBarAppearanceUpdate()
            }
            reply(.success("OK"))
        case "settings":
            if let url = URL(string:UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            reply(.success("OK"))
        case "exportAudit","exportCsv": export(action,data,reply)
        default:reply(.failure(DoctorError("Άγνωστο αίτημα.")))
        }
    }
    private func export(_ action: String,_ content: String,_ reply: @escaping Completion) {
        let csv = action=="exportCsv"
        let html = (content.hasPrefix("<!doctype html><html lang=\"el\">") || content.hasPrefix("<!doctype html><html lang=\"en\">"))
        guard exportReply == nil,presentedViewController == nil,content.utf8.count<=12000000,
              (csv ? content.hasPrefix("Time,Signal,Label,Value,Unit,Demo") : (html || content.hasPrefix("{"))) else {
            reply(.failure(DoctorError("Η εξαγωγή δεν είναι διαθέσιμη.")));return
        }
        let ext = csv ? "csv" : (html ? "html" : "json")
        let path = FileManager.default.temporaryDirectory.appendingPathComponent("Dci-Doctor-\(Int(Date().timeIntervalSince1970)).\(ext)")
        do {
            try Data(((csv ? "\u{FEFF}" : "")+content).utf8).write(to:path,options:[.atomic,.completeFileProtection])
            exportFile = path;exportReply = reply
            let picker = UIDocumentPickerViewController(forExporting:[path],asCopy:true)
            picker.delegate = self;picker.isModalInPresentation = true
            present(picker,animated:true)
        } catch { reply(.failure(error)) }
    }
    func documentPicker(_ controller: UIDocumentPickerViewController,didPickDocumentsAt urls: [URL]) { finishExport("OK") }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { finishExport("") }
    private func finishExport(_ value: String) {
        if let file = exportFile { try? FileManager.default.removeItem(at:file) }
        exportFile = nil
        let reply = exportReply;exportReply = nil;reply?(.success(value))
    }
}

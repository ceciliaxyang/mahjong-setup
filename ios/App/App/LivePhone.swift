import ActivityKit
import Capacitor
import WebKit

/* Keeps the Live Activity in step with the page. The page says where it is each time that changes (js/app.js: tellPhone); if
   Next was tapped on the lock screen meanwhile, the page is told, and goes to that step (fromPhone). */
class PageViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        webView?.configuration.userContentController.add(self, name: "live")
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard #available(iOS 17.0, *), let m = message.body as? [String: Any] else { return }
        if m["ask"] as? Bool == true {   // (the app opened again, back on its step)
            if UserDefaults.standard.data(forKey: SetupLive.aheadKey) != nil { catchUp() } else { webView?.evaluateJavaScript("tellPhone()") }
            return
        }
        guard m["begun"] as? Bool == true else { return LivePhone.end() }   // (back on the starting screen)
        var s = SetupAttributes.ContentState()
        s.step = m["step"] as? Int ?? 0
        s.flowers = m["flowers"] as? Bool ?? true
        s.dice = m["dice"] as? [Int] ?? s.dice
        s.dealer = m["dealer"] as? Int ?? 0
        s.hand = m["hand"] as? Int ?? 1
        s.winner = m["winner"] as? String
        s.prev = m["prev"] as? String
        LivePhone.show(s)
    }

    func catchUp() {
        guard #available(iOS 17.0, *), let d = UserDefaults.standard.data(forKey: SetupLive.aheadKey), let json = String(data: d, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.fromPhone ? fromPhone(\(json)) : false") { done, _ in
            if done as? Bool == true { UserDefaults.standard.removeObject(forKey: SetupLive.aheadKey) }
        }
    }
}

@available(iOS 17.0, *)
enum LivePhone {
    private static let shownKey = "live.shown"   // it's been put up for this setup: swiped away, it stays away until the next one
    private static let install = Bundle.main.bundlePath   // (an update takes it down too, and then it goes back up: the path is new each time)

    static func show(_ s: SetupAttributes.ContentState) {
        UserDefaults.standard.removeObject(forKey: SetupLive.aheadKey)
        if let a = Activity<SetupAttributes>.activities.first(where: { $0.activityState == .active || $0.activityState == .stale }) {
            Task { await a.update(SetupLive.content(s)) }
        } else if UserDefaults.standard.string(forKey: shownKey) != install, ActivityAuthorizationInfo().areActivitiesEnabled {
            if (try? Activity.request(attributes: SetupAttributes(), content: SetupLive.content(s))) != nil { UserDefaults.standard.set(install, forKey: shownKey) }
        }
    }

    static func end() {
        UserDefaults.standard.removeObject(forKey: shownKey)
        UserDefaults.standard.removeObject(forKey: SetupLive.aheadKey)
        Task { for a in Activity<SetupAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) } }
    }
}

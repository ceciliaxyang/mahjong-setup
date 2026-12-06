import UIKit
import Capacitor
import CoreMotion
import AVFoundation

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = PageViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    // The screen stays on while the app is open: setting up, everyone's hands are full of tiles (iOS lets the
    // screen sleep again as soon as the app is left)
    func sceneDidBecomeActive(_ scene: UIScene) {
        UIApplication.shared.isIdleTimerDisabled = true
        startMotion()
        watchVolume()
        (window?.rootViewController as? PageViewController)?.catchUp()   // (Next may have been tapped on the lock screen)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        motion.stopAccelerometerUpdates()
        sending = false
    }

    // The phone's movement goes to the page (js/motion.js): shake to roll the dice, tip it to slide the tiles. The page
    // says whether it wants it just now; when it doesn't, it's only asked again now and then. (No permission needed.)
    private let motion = CMMotionManager()
    private var sending = false

    private func startMotion() {
        guard motion.isAccelerometerAvailable, !motion.isAccelerometerActive else { return }
        motion.accelerometerUpdateInterval = 0.4
        motion.startAccelerometerUpdates(to: .main) { [weak self] data, _ in
            guard let self = self, let a = data?.acceleration, !self.sending,
                  let page = (self.window?.rootViewController as? CAPBridgeViewController)?.webView else { return }
            self.sending = true
            page.evaluateJavaScript("window.phoneMoved ? phoneMoved(\(a.x), \(a.y), \(a.z)) : false") { wanted, _ in
                self.sending = false
                let every = (wanted as? Bool ?? false) ? 1.0 / 60 : 0.4
                if self.motion.accelerometerUpdateInterval != every { self.motion.accelerometerUpdateInterval = every }
            }
        }
    }

    // Sound, like Instagram: it starts quiet when the phone is on silent (the page plays it as "ambient" sound: js/sound.js),
    // and pressing a volume button means "I want to hear it", so the page is told and plays it even on silent from then on.
    // (Only a change is seen: at full volume, pressing volume up again isn't.)
    private var volumeWatch: NSKeyValueObservation?

    private func watchVolume() {
        let session = AVAudioSession.sharedInstance()
        try? session.setActive(true)   // (each time the app comes back, so volume changes are reported after a call or sleep)
        guard volumeWatch == nil else { return }
        try? session.setCategory(.ambient)   // (ambient leaves any music playing; the page may change it: js/sound.js)
        try? session.setActive(true)
        volumeWatch = session.observe(\.outputVolume) { [weak self] _, _ in
            DispatchQueue.main.async {
                guard UIApplication.shared.applicationState == .active,
                      let page = (self?.window?.rootViewController as? CAPBridgeViewController)?.webView else { return }
                page.evaluateJavaScript("window.volumePressed ? volumePressed() : false")
            }
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

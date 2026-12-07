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
        watchRinger()
        (window?.rootViewController as? PageViewController)?.catchUp()   // (Next may have been tapped on the lock screen)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        motion.stopAccelerometerUpdates()
        sending = false
        ringTimer?.invalidate(); ringTimer = nil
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
    // and pressing a volume button means "I want to hear it", so the page is told and plays it even on silent, until the switch is flipped to silent again (watchRinger).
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

    // The ring/silent switch, like Instagram again: flipping it to silent makes the app quiet again, even after a volume
    // press. iOS doesn't say where the switch is, but a system sound isn't played on silent, so its "done" comes straight
    // back; a moment of silence is played every second to tell. Only the flip to silent is passed on (js/sound.js).
    private var ringTimer: Timer?
    private var silence: SystemSoundID = 0
    private var silent: Bool?
    private var asking = false

    private func watchRinger() {
        guard ringTimer == nil else { return }
        if silence == 0 {
            // half a second of silence (a WAV: 8 kHz, 16-bit, mono), written once to the app's temporary folder
            let rate: UInt32 = 8000, bytes = rate   // (0.5 s × 2 bytes)
            var wav = Data()
            func put(_ v: UInt32) { var x = v.littleEndian; wav.append(Data(bytes: &x, count: 4)) }
            func put16(_ v: UInt16) { var x = v.littleEndian; wav.append(Data(bytes: &x, count: 2)) }
            wav.append("RIFF".data(using: .ascii)!); put(36 + bytes); wav.append("WAVEfmt ".data(using: .ascii)!)
            put(16); put16(1); put16(1); put(rate); put(rate * 2); put16(2); put16(16)
            wav.append("data".data(using: .ascii)!); put(bytes); wav.append(Data(count: Int(bytes)))
            let url = FileManager.default.temporaryDirectory.appendingPathComponent("ringer-check.wav")
            guard (try? wav.write(to: url)) != nil else { return }
            AudioServicesCreateSystemSoundID(url as CFURL, &silence)
        }
        ringTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.askRinger() }
    }

    private func askRinger() {
        guard !asking, silence != 0 else { return }
        asking = true
        let began = CACurrentMediaTime()
        AudioServicesPlaySystemSoundWithCompletion(silence) { [weak self] in
            let now = CACurrentMediaTime() - began < 0.1   // (back at once: the switch is on silent)
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.asking = false
                let was = self.silent
                self.silent = now
                guard now, was == false,
                      let page = (self.window?.rootViewController as? CAPBridgeViewController)?.webView else { return }
                page.evaluateJavaScript("window.ringerSilenced ? ringerSilenced() : false")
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

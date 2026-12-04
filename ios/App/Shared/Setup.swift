import ActivityKit
import AppIntents
import Foundation

/* The Live Activity: where the setup has got to, on the lock screen and in the Dynamic Island. Shared by the app (which starts
   it and keeps it in step with the page: App/LivePhone.swift) and the card itself (LiveActivity/SetupLive.swift). */
@available(iOS 17.0, *)
struct SetupAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var step = 0              // 0 Build the wall … 7 Next hand (5, Swap flowers, is skipped without flowers)
        var flowers = true
        var dice = [3, 5, 2]
        var dealer = 0            // where the dealer sits, seen from the phone: 0 here, 1 on the right, 2 opposite, 3 on the left
        var hand = 1
        var winner: String?       // who won this hand, once picked on the card or in the app: you (the dealer), other, draw
        var prev: String?         // who won the last one

        var total: Int { dice.reduce(0, +) }
        var wall: Int { (dealer + (total - 1) % 4) % 4 }   // the wall the count lands on, seen from the phone
        var number: Int { !flowers && step > 5 ? step : step + 1 }
        var count: Int { flowers ? 8 : 7 }
        var nextDealer: Int { winner == "other" ? (dealer + 1) % 4 : dealer }
        var canGoOn: Bool { step < 7 || winner != nil }   // (the next hand waits for who won)

        // as the page's own Next and Start the next hand do (js/app.js: actions)
        mutating func goOn() {
            guard canGoOn else { return }
            if step < 7 { step += 1; if step == 5 && !flowers { step = 6 } }
            else { dealer = nextDealer; prev = winner; winner = nil; hand += 1; step = 0 }
        }
    }
}

@available(iOS 17.0, *)
enum SetupLive {
    static let aheadKey = "live.ahead"
    // (the page forgets a setup after three hours too: js/app.js RESUME_MS)
    static func content(_ s: SetupAttributes.ContentState) -> ActivityContent<SetupAttributes.ContentState> { .init(state: s, staleDate: .now + 3 * 3600) }

    // a button tapped on the card: it changes there and then, without the app opening. The page catches up when it's next looked at
    // (LivePhone.catchUp)
    static func tapped(_ change: (inout SetupAttributes.ContentState) -> Void) async {
        for a in Activity<SetupAttributes>.activities {
            var s = a.content.state
            change(&s)
            UserDefaults.standard.set(try? JSONEncoder().encode(s), forKey: aheadKey)
            await a.update(content(s))
        }
    }
}

@available(iOS 17.0, *)
struct NextStep: LiveActivityIntent {
    static var title: LocalizedStringResource = "Next step"
    static var isDiscoverable = false

    func perform() async throws -> some IntentResult {
        await SetupLive.tapped { $0.goOn() }
        return .result()
    }
}

/* Who won?, on the last step */
@available(iOS 17.0, *)
struct PickWinner: LiveActivityIntent {
    static var title: LocalizedStringResource = "Who won?"
    static var isDiscoverable = false
    @Parameter(title: "Winner") var winner: String

    init() {}
    init(_ winner: String) { self.winner = winner }

    func perform() async throws -> some IntentResult {
        await SetupLive.tapped { if $0.step == 7 { $0.winner = winner } }
        return .result()
    }
}

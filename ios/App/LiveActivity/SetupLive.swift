import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

@main
struct SetupLiveBundle: WidgetBundle {
    var body: some Widget { SetupLiveActivity() }
}

/* The colours ("Ink") and words, as designed in preview/live-activity.html */
extension Color {
    static let card = Color(red: 27 / 255, green: 28 / 255, blue: 26 / 255), ink = Color(red: 251 / 255, green: 249 / 255, blue: 242 / 255)
    static let dealer = Color(red: 200 / 255, green: 48 / 255, blue: 44 / 255), mint = Color(red: 143 / 255, green: 217 / 255, blue: 182 / 255)
}

extension SetupAttributes.ContentState {
    var asking: Bool { step == 7 && winner == nil }   // who won?
    var title: String { asking ? "Who won?" : ["Build the wall", "Roll the dice", "Find the wall", "Break the wall", "Deal", "Swap flowers", "Start playing", "Next hand"][step] }
    var short: String { ["Build wall", "Roll dice", "Find wall", "Break wall", "Deal", "Swap flowers", "Play game", "Next hand"][step] }
    var words: String {
        switch step {
        case 0: return "Each player builds a wall \(flowers ? 18 : 17) tiles long and 2 high"
        case 1: return "The dealer rolls and adds up the numbers"
        case 2: return "Count the walls counter-clockwise until you reach the dice total"
        case 3: return "On that wall, count the same number of stacks to find the split"
        case 4: return "Dealer gets 14 tiles, everyone else gets 13"
        case 5: return "Put them face up and replace from where the wall was broken"
        case 6: return "Dealer discards first, then players go counter-clockwise"
        default:
            return winner == "other" ? "The dealer moves to the right" : "The dealer stays the same"
        }
    }
    var button: String { step == 7 ? "Next hand" : "Next" }
}

struct SetupLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: SetupAttributes.self) { c in
            HStack(spacing: 14) {
                Stage(s: c.state)
                Words(s: c.state)
            }
            .padding(EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 16))
            .frame(maxWidth: .infinity, minHeight: 140, alignment: .leading)
            .activityBackgroundTint(.card)
            .activitySystemActionForegroundColor(.ink)
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Count(s: c.state).font(.system(size: 15, weight: .semibold)).padding(.leading, 6) }
                DynamicIslandExpandedRegion(.bottom) {
                    HStack(spacing: 14) {
                        Stage(s: c.state).scaleEffect(0.76).frame(width: 114, height: 85)
                        Words(s: c.state, tight: true)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, -8)
                }
            } compactLeading: {
                Count(s: c.state).font(.system(size: 15, weight: .semibold)).padding(.leading, 4)
            } compactTrailing: {
                Text(c.state.short).font(.system(size: 11.5, weight: .semibold)).foregroundStyle(Color.mint)
                    .multilineTextAlignment(.center).lineLimit(2).lineSpacing(-1).minimumScaleFactor(0.8).frame(maxWidth: 62)
                    .contentTransition(.opacity)
            } minimal: {
                Text("\(c.state.number)").font(.system(size: 15, weight: .semibold)).contentTransition(.numericText())
            }
            .keylineTint(.mint)
        }
    }
}

struct Count: View {
    let s: SetupAttributes.ContentState
    var body: some View {
        (Text("\(s.number)").foregroundStyle(.white) + Text("/\(s.count)").foregroundStyle(.white.opacity(0.55)))
            .monospacedDigit().contentTransition(.numericText())
    }
}

struct Words: View {
    let s: SetupAttributes.ContentState
    var tight = false   // (the Dynamic Island, opened: a little less room)
    var body: some View {
        VStack(alignment: .leading, spacing: tight ? 5 : 8) {
            VStack(alignment: .leading, spacing: tight ? 0 : 2) {
                Text(s.title).font(.custom("InstrumentSerif-Regular", fixedSize: tight ? 21 : 23)).kerning(-0.28)
                if !s.asking { Text(s.words).font(.system(size: tight ? 13 : 14)).foregroundStyle(Color.ink.opacity(0.64)).lineLimit(3).minimumScaleFactor(0.85)
                    .fixedSize(horizontal: false, vertical: true) }
            }
            .foregroundStyle(Color.ink)
            .contentTransition(.opacity)
            if s.asking {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(spacing: 6) { who("Dealer", "you"); who("No one", "draw") }
                    who("Someone else", "other")
                }
                .fixedSize()
            } else {
                HStack(spacing: 10) {
                    if s.step == 1 {
                        HStack(spacing: 0) {
                            change("minus", -1, "Lower", off: s.total <= 3)
                            Text("\(s.total)").font(.system(size: 15, weight: .semibold)).monospacedDigit().foregroundStyle(Color.ink)
                                .contentTransition(.numericText()).frame(width: 27)
                            change("plus", 1, "Higher", off: s.total >= 18)
                        }
                    }
                    Button(intent: NextStep()) { pill(s.button) }.buttonStyle(.plain)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
    func change(_ icon: String, _ by: Int, _ name: String, off: Bool) -> some View {
        Button(intent: ChangeTotal(by)) {
            Image(systemName: icon).font(.system(size: 12, weight: .semibold)).foregroundStyle(Color.ink.opacity(off ? 0.35 : 1))
                .frame(width: tight ? 27 : 30, height: tight ? 27 : 30).background(Color.ink.opacity(0.14), in: Circle())
        }
        .buttonStyle(.plain).disabled(off).accessibilityLabel(name)
    }
    func who(_ name: String, _ winner: String) -> some View { Button(intent: PickWinner(winner)) { pill(name) }.buttonStyle(.plain) }
    func pill(_ name: String) -> some View {
        Text(name).font(.system(size: 14, weight: .medium)).foregroundStyle(.white).lineLimit(1)
            .padding(.horizontal, 14).frame(height: tight ? 27 : 30).background(.white.opacity(0.14), in: Capsule())
    }
}

/* ── the picture. Everything is always there, and each part shows on its own step: as the step changes, parts slide, turn, grow and
   fade into place (for under 2 seconds, all a Live Activity can do), then keep still ── */
struct Part: ViewModifier {
    let on: Bool
    var x: CGFloat = 0, y: CGFloat = 0, turn: Double = 0, size: CGFloat = 1, anchor: UnitPoint = .center   // how it waits, before it comes in
    var fade: Animation = .easeOut(duration: 0.3), move: Animation = .easeOut(duration: 0.5), spin: Animation? = nil
    // (leaving, it fades where it is, and only then goes back to wait)
    static let gone = Animation.easeIn(duration: 0.24), back = Animation.linear(duration: 0.01).delay(0.3)

    func body(content: Content) -> some View {
        content
            // (moving comes first: a picture's position follows the animation nearest to it. Turned before it's moved, so it comes from where it should)
            .scaleEffect(on ? 1 : size, anchor: anchor).animation(on ? move : Part.back, value: on)
            .rotationEffect(.degrees(on ? 0 : turn), anchor: anchor).animation(on ? spin ?? move : Part.back, value: on)
            .offset(x: on ? 0 : x, y: on ? 0 : y).animation(on ? move : Part.back, value: on)
            .compositingGroup()   // (so the fade keeps its own time)
            .opacity(on ? 1 : 0).animation(on ? fade : Part.gone, value: on)
    }
}

struct Stage: View {
    let s: SetupAttributes.ContentState

    func image(_ name: String, _ w: CGFloat, _ h: CGFloat) -> some View { Image(name).resizable().frame(width: w, height: h) }
    static func curve(_ a: Double, _ b: Double, _ c: Double, _ d: Double, _ t: Double, after: Double = 0) -> Animation { .timingCurve(a, b, c, d, duration: t).delay(after) }

    var body: some View {
        ZStack { table; dice; hand; flower; seats }
            .frame(width: 150, height: 112)
            .accessibilityHidden(true)
    }

    // 1: a square, then each wall's pushed in and along, its end passing the next one's
    // 3: the wall that was counted to lights up · 4: it splits
    static let walls: [(name: String, x: CGFloat, y: CGFloat, turn: Double, size: CGFloat, anchor: UnitPoint, gap: CGSize)] = [
        ("w", -8.3, -4.7, 0, 0.983, UnitPoint(x: 0.575, y: 0.087), CGSize(width: 5.2, height: 0)),
        ("n", -12, 4.8, 2, 1, UnitPoint(x: 0.181, y: 0.395), CGSize(width: 0.8, height: -4.6)),
        ("e", 8.2, 8.4, 0, 1.023, UnitPoint(x: 0.453, y: 0.797), CGSize(width: -6.6, height: 0)),
        ("s", 8.1, -8.2, -1.6, 1, UnitPoint(x: 0.881, y: 0.52), CGSize(width: 0.8, height: 5.8)),
    ]
    var lit: String { ["e", "s", "w", "n"][s.wall] }
    var table: some View {
        let w: CGFloat = 137.5, h: CGFloat = 112, finding = s.step == 2 || s.step == 3, split = s.step == 3
        return ZStack {
            ForEach(Stage.walls, id: \.name) { v in
                image("wall_" + v.name, w, h).modifier(Part(on: s.step == 0, x: v.x, y: v.y, turn: v.turn, size: v.size, anchor: v.anchor,
                    fade: .easeOut(duration: 0.3).delay(0.1), move: Stage.curve(0.45, 0, 0.2, 1, 0.95, after: 0.8)))
                image("dim_" + v.name, w, h).opacity(finding && !(split && v.name == lit) ? 1 : 0)
                    .animation(split ? .linear(duration: 0.01) : finding ? .easeOut(duration: 0.4).delay(0.15) : Part.gone, value: s.step)
                if v.name == lit {
                    image("hot_\(lit)_\(min(18, s.total))a", w, h).opacity(finding ? 1 : 0)
                        .animation(finding ? .easeOut(duration: 0.5).delay(0.7) : Part.gone, value: finding)
                    if s.total < 18 {
                        image("hot_\(lit)_\(s.total)b", w, h).colorMultiply(Color(white: split ? 0.66 : 1))
                            .offset(split ? v.gap : .zero)
                            .animation(split ? Stage.curve(0.45, 0, 0.2, 1, 1.6, after: 0.2) : Part.back, value: split)
                            .opacity(finding ? 1 : 0)
                            .animation(finding ? .easeOut(duration: 0.5).delay(0.7) : Part.gone, value: finding)
                    }
                }
            }
        }
    }

    // 2: the dice are thrown down from the top: together at first and nearer you, then scattering as they land and roll to a stop
    static let throwing: [(from: CGFloat, to: CGSize, turn: Double, rest: Double, at: UnitPoint, after: Double)] = [
        (32, CGSize(width: 2, height: 15), -251, -9, UnitPoint(x: 0.167, y: 0.53), 0.08),
        (8, CGSize(width: -6, height: -21), 193, 7, UnitPoint(x: 0.484, y: 0.39), 0),
        (-35, CGSize(width: 1, height: 12), 286, 14, UnitPoint(x: 0.817, y: 0.56), 0.14),
    ]
    var dice: some View {
        ZStack {
            ForEach(0..<3, id: \.self) { i in
                let d = Stage.throwing[i]
                image("die_\(i)_\(min(6, max(1, s.dice[i])))", 124, 51.3)
                    .rotationEffect(.degrees(d.rest), anchor: d.at)
                    .modifier(Part(on: s.step == 1, x: d.from, y: -62 - d.to.height, turn: d.turn, size: 1.3, anchor: d.at,
                                   fade: .easeOut(duration: 0.12).delay(d.after), move: Stage.curve(0.3, 0.8, 0.4, 1.12, 0.75, after: d.after),
                                   spin: Stage.curve(0.2, 0.7, 0.2, 1, 1.15, after: d.after)))
                    .offset(d.to)
            }
        }
    }

    // 5: the dealer's hand, as it's dealt: four tiles, four, four, then two (the nearest are drawn last, in front)
    var hand: some View {
        ZStack {
            ForEach([3, 2, 1, 0], id: \.self) { i in
                let after = 0.15 + Double(i) * 0.34
                image("hand_\(i)", 150, 77.3).modifier(Part(on: s.step == 4, y: -16, fade: .easeOut(duration: 0.22).delay(after), move: Stage.curve(0.2, 0.9, 0.3, 1, 0.5, after: after)))
            }
        }
    }

    // 6: the blossom starts down straight away, turning, as its tile appears
    var flower: some View {
        ZStack {
            image("bloom_tile", 124, 94.7).modifier(Part(on: s.step == 5, y: 8, fade: .easeOut(duration: 0.3).delay(0.15), move: .easeOut(duration: 0.5).delay(0.15)))
            image("bloom_flower", 124, 94.7).modifier(Part(on: s.step == 5, y: -52, turn: -170, size: 0.45, anchor: UnitPoint(x: 0.75, y: 0.71),
                fade: .easeOut(duration: 0.2), move: Stage.curve(0.3, 0.45, 0.4, 1, 1.8)))
        }
    }

    // 7: the players, the dealer last · 8: the dealer moves on, so everyone's wind goes round one place
    var seats: some View {
        let on = s.step >= 6, turn = -90 * Double(s.dealer + (s.step == 7 && s.winner == "other" ? 1 : 0))
        let round = Stage.curve(0.4, 0, 0.2, 1, 1, after: 0.15)
        return ZStack {
            ForEach(0..<4, id: \.self) { i in
                let at = [CGSize(width: 0, height: 39), CGSize(width: 39, height: 0), CGSize(width: 0, height: -39), CGSize(width: -39, height: 0)][i]
                let after = i == 0 ? 0.5 : 0.1 + Double(i) * 0.09
                Text(["東", "南", "西", "北"][i]).font(.custom("PingFangTC-Medium", fixedSize: 14)).foregroundStyle(i == 0 ? .white : Color.ink)
                    .frame(width: 34, height: 34)
                    .background { if i == 0 { Circle().fill(Color.dealer) } else { Circle().strokeBorder(Color.ink.opacity(0.24), lineWidth: 1.5) } }
                    .rotationEffect(.degrees(-turn)).animation(on ? round : Part.back, value: turn)
                    .modifier(Part(on: on, size: 0.5, fade: .easeOut(duration: 0.3).delay(after), move: Stage.curve(0.2, 1.4, 0.4, 1, 0.6, after: after)))
                    .offset(at)
            }
        }
        .frame(width: 112, height: 112)
        .rotationEffect(.degrees(turn)).animation(on ? round : Part.back, value: turn)
    }
}

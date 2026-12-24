import SwiftUI
import WidgetKit

/// The formats a verse is set in: three on the home screen, and two on the lock screen, the
/// rectangle under the clock and the line over it.
enum Format {
    case small, medium, large, rectangle, line

    /// The sizes the verse is tried in, the largest first, as a verse's picture sets a short
    /// verse larger.
    var sizes: [CGFloat] {
        switch self {
        case .small: [17, 15.5, 14]
        case .medium: [20, 18, 16]
        case .large: [28, 24, 21]
        case .rectangle, .line: [12.5, 11.5]
        }
    }

    /// The size of the reference's capitals.
    var caps: CGFloat {
        switch self {
        case .small: 9.5
        case .medium: 10
        case .large: 11
        case .rectangle, .line: 8.5
        }
    }
}

/// The verse for today: the words in the serif and the reference under them in small spaced
/// capitals, in the colour of the verse's part of the Bible.
struct VerseView: View {
    let verse: Verse
    let format: Format
    /// False where the system draws a widget in one tint of its own: on the lock screen, on a
    /// tinted home screen and in StandBy at night. The words are then set in its two strengths.
    let inked: Bool

    var body: some View {
        if format == .line {
            // One line of the system's own type, which it shortens itself.
            Text("\(verse.reference) · \(verse.text.cut(to: 60))")
        } else {
            VStack(alignment: .leading, spacing: format == .rectangle ? 2 : 6) {
                ViewThatFits(in: .vertical) {
                    ForEach(settings, id: \.self) { setting in
                        Text(setting.words)
                            .font(Faces.scripture(setting.size))
                            .lineSpacing(setting.size * 0.08)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .foregroundStyle(inked ? AnyShapeStyle(Ink.words) : AnyShapeStyle(.primary))
                Text(verse.reference)
                    .font(Faces.caps(format.caps))
                    .textCase(.uppercase)
                    .tracking(format.caps * 0.12)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .foregroundStyle(inked ? AnyShapeStyle(Ink.accent(verse)) : AnyShapeStyle(.secondary))
                    .widgetAccentable()
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text("\(verse.text) \(verse.reference)"))
        }
    }

    /// One way to set the verse.
    private struct Setting: Hashable {
        let words: String
        let size: CGFloat
    }

    /// The ways to set the verse, of which the first that fits is shown: whole at each size, then
    /// at the smallest cut at a word, shorter and shorter.
    private var settings: [Setting] {
        let smallest = format.sizes.last ?? 14
        var ways = format.sizes.map { Setting(words: verse.text, size: $0) }
        for length in [240, 205, 175, 150, 130, 112, 96, 82, 70, 60, 50, 40] where length < verse.text.count {
            let way = Setting(words: verse.text.cut(to: length), size: smallest)
            if !ways.contains(way) { ways.append(way) }
        }
        return ways
    }
}

import AppIntents
import SwiftUI
import WidgetKit

/// A translation the verse can be shown in, as a widget's settings list them.
struct TranslationChoice: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Translation"
    static let defaultQuery = TranslationQuery()

    let id: String
    let name: String

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(name)")
    }

    init(_ translation: Verses.Translation) {
        id = translation.id
        name = translation.name
    }
}

/// The bundled translations, with the one in the phone's language chosen until the reader
/// chooses another.
struct TranslationQuery: EntityQuery {
    func entities(for identifiers: [String]) async throws -> [TranslationChoice] {
        Verses.bundled.translations.filter { identifiers.contains($0.id) }.map { TranslationChoice($0) }
    }

    func suggestedEntities() async throws -> [TranslationChoice] {
        Verses.bundled.translations.map { TranslationChoice($0) }
    }

    func defaultResult() async -> TranslationChoice? {
        Verses.bundled.preferred.map { TranslationChoice($0) }
    }
}

/// A widget's own settings: hold it, then Edit Widget.
struct VerseSettings: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Verse for today"
    static let description = IntentDescription("Choose the translation the verse is shown in.")

    @Parameter(title: "Translation")
    var translation: TranslationChoice?
}

struct VerseEntry: TimelineEntry {
    /// The midnight the verse's day starts at.
    let date: Date
    let verse: Verse?
}

/// A week of days ahead, each from its midnight, and a new week when they run out: the verse
/// changes by itself, whether or not Sinai has been opened.
struct VerseTimeline: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> VerseEntry {
        entry(.now, nil)
    }

    func snapshot(for settings: VerseSettings, in context: Context) async -> VerseEntry {
        entry(.now, settings)
    }

    func timeline(for settings: VerseSettings, in context: Context) async -> Timeline<VerseEntry> {
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: .now)
        let days = (0..<7).compactMap { calendar.date(byAdding: .day, value: $0, to: today) }
        return Timeline(entries: days.map { entry($0, settings) }, policy: .atEnd)
    }

    private func entry(_ date: Date, _ settings: VerseSettings?) -> VerseEntry {
        let verse = Verses.bundled.verse(day: Verses.day(date), in: settings?.translation?.id)
        return VerseEntry(date: date, verse: verse)
    }
}

struct VerseEntryView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var rendering
    let entry: VerseEntry

    var body: some View {
        if let verse = entry.verse {
            VerseView(verse: verse, format: format, inked: rendering == .fullColor)
                .containerBackground(for: .widget) { Ink.ground(verse) }
                // The web's address under the app's own scheme (`address.ts`).
                .widgetURL(URL(string: "sinai://read/\(verse.address)"))
        } else {
            Color.clear.containerBackground(for: .widget) { Ink.ground(nil) }
        }
    }

    private var format: Format {
        switch family {
        case .systemSmall: .small
        case .systemMedium: .medium
        case .accessoryRectangular: .rectangle
        case .accessoryInline: .line
        default: .large
        }
    }
}

/// The verse for today, on the home screen and the lock screen. A tap opens Sinai at the verse.
@main
struct VerseWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "verse", intent: VerseSettings.self, provider: VerseTimeline()) { entry in
            VerseEntryView(entry: entry)
        }
        .configurationDisplayName("Verse for today")
        .description("A verse for each day of the year, in the translation you choose.")
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline,
        ])
    }
}

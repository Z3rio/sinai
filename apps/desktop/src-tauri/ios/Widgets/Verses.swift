import Foundation

/// The verse for a day, as a widget shows it.
struct Verse: Equatable {
    /// The place as the translation names and numbers it: `Psalm 23:1–2`.
    var reference: String
    var text: String
    /// The verse's address on the web, after `/read/`: `kjv/psalms/23#v1`.
    var address: String
    /// The colour of the part of the Bible it is from, as `sections.ts` gives it.
    var hue: Double
    var chroma: Double
}

/// Every day's verse in every bundled translation: `verses.json`, which `bible build-widget`
/// writes when the app is built, from the list Today reads (`src/data/daily.json`). A widget
/// cannot open a Bible module and asks nothing of the app or the network, so this is all it knows.
struct Verses: Decodable {
    struct Translation: Decodable {
        let id: String
        let name: String
        let language: String
    }

    struct Day: Decodable {
        struct Words: Decodable {
            let reference: String
            let text: String
            let address: String
        }

        let hue: Double
        let chroma: Double
        /// By the translation's id; a translation that leaves the verse out is not there.
        let verses: [String: Words]
    }

    let translations: [Translation]
    /// A day is named `12-24`.
    let days: [String: Day]

    /// Where the file and the typefaces are: in the extension itself.
    static var folder = Bundle.main.resourceURL

    static let bundled: Verses = {
        guard let file = folder?.appendingPathComponent("verses.json"),
              let data = try? Data(contentsOf: file),
              let read = try? JSONDecoder().decode(Verses.self, from: data)
        else { return Verses(translations: [], days: [:]) }
        return read
    }()

    /// A date as the list names its days, where the phone is.
    static func day(_ date: Date, in zone: TimeZone = .current) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let parts = calendar.dateComponents([.month, .day], from: date)
        return String(format: "%02d-%02d", parts.month ?? 1, parts.day ?? 1)
    }

    /// The translation in the phone's language; the King James Version for English and for a
    /// language no bundled translation is in.
    var preferred: Translation? {
        let spoken = Locale.preferredLanguages.first?.prefix(2) ?? "en"
        return translations.first { spoken != "en" && $0.language == spoken }
            ?? translations.first { $0.id == "kjv" }
            ?? translations.first
    }

    /// A day's verse in the translation chosen, or in the nearest one that has it.
    func verse(day: String, in translation: String?) -> Verse? {
        guard let found = days[day] else { return nil }
        let wanted = [translation, preferred?.id].compactMap { $0 } + translations.map(\.id)
        guard let words = wanted.lazy.compactMap({ found.verses[$0] }).first else { return nil }
        return Verse(
            reference: words.reference, text: words.text, address: words.address,
            hue: found.hue, chroma: found.chroma
        )
    }
}

extension String {
    /// The words that fit in so many letters, ending at a word with an ellipsis: a verse too long
    /// for a widget is cut, never shrunk until it cannot be read.
    func cut(to length: Int) -> String {
        guard count > length else { return self }
        var short = ""
        for word in split(separator: " ") {
            if short.count + word.count + 1 >= length { break }
            if !short.isEmpty { short += " " }
            short += String(word)
        }
        return short.trimmingCharacters(in: CharacterSet(charactersIn: ",;:.–—")) + "…"
    }
}

// Draws the widgets on a Mac, as pictures to look at, and checks what they are made from. Not
// part of the app: the Widgets workflow compiles it with the widgets' own sources (all but
// VerseWidget.swift, which only an iPhone's system can run) and keeps the pictures.
//
//   pictures <folder with verses.json and the typefaces> <folder for the pictures>

import AppKit
import SwiftUI

/// A day and a translation to draw: a short verse, a long one, each part's colour.
private let SAMPLES = [
    ("12-24", "kjv"), ("01-16", "swe1917"), ("02-29", "bsb"), ("07-07", "kjv"), ("01-01", "kjv"),
    ("03-06", "kjv"),
]

private func check(_ holds: Bool, _ what: String) {
    guard !holds else { return }
    FileHandle.standardError.write(Data("Wrong: \(what)\n".utf8))
    exit(1)
}

/// The home screen's three widgets and the lock screen's two, at an iPhone's sizes.
private struct Sheet: View {
    let verse: Verse

    var body: some View {
        HStack(alignment: .top, spacing: 28) {
            VStack(alignment: .leading, spacing: 22) {
                HStack(spacing: 22) {
                    home(.small, 158)
                    home(.medium, 338)
                }
                home(.large, 338, 354)
            }
            // The lock screen draws a widget in white over the wallpaper.
            VStack(spacing: 8) {
                VerseView(verse: verse, format: .line, inked: false)
                    .font(.system(size: 15, weight: .semibold))
                    .lineLimit(1)
                Text("9:41").font(.system(size: 92, weight: .semibold, design: .rounded))
                VerseView(verse: verse, format: .rectangle, inked: false)
                    .frame(width: 160, height: 72)
                    .padding(.top, 6)
            }
            .frame(width: 300)
            .foregroundStyle(.white)
            .environment(\.colorScheme, .dark)
        }
        .padding(32)
        .background(
            LinearGradient(
                colors: [Color(white: 0.42), Color(white: 0.2)], startPoint: .top, endPoint: .bottom
            )
        )
    }

    private func home(_ format: Format, _ width: CGFloat, _ height: CGFloat = 158) -> some View {
        VerseView(verse: verse, format: format, inked: true)
            .padding(16)
            .frame(width: width, height: height)
            .background(Ink.ground(verse))
            .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
}

@main
enum Pictures {
    @MainActor
    static func main() throws {
        _ = NSApplication.shared
        let arguments = CommandLine.arguments
        check(arguments.count == 3, "give the folder of verses.json and a folder for the pictures")
        Verses.folder = URL(fileURLWithPath: arguments[1])
        let out = URL(fileURLWithPath: arguments[2])
        try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)

        let verses = Verses.bundled
        check(verses.days.count == 366, "verses.json has \(verses.days.count) days")
        for translation in verses.translations {
            let has = verses.days.values.filter { $0.verses[translation.id] != nil }.count
            print("\(translation.name): \(has) days")
        }
        check(verses.days.keys.allSatisfy { verses.verse(day: $0, in: nil) != nil }, "a day without a verse")

        let leap = DateComponents(year: 2028, month: 2, day: 29, hour: 23)
        var calendar = Calendar(identifier: .gregorian)
        let stockholm = TimeZone(identifier: "Europe/Stockholm") ?? .current
        calendar.timeZone = stockholm
        let late = calendar.date(from: leap) ?? .now
        check(Verses.day(late, in: stockholm) == "02-29", "the day where the phone is")
        check(Verses.day(late.addingTimeInterval(3600), in: stockholm) == "03-01", "the day after midnight")

        let psalm = "The LORD is my shepherd; I shall not want."
        check(psalm.cut(to: 80) == psalm, "a verse that fits is left whole")
        check(psalm.cut(to: 30) == "The LORD is my shepherd; I…", "a verse is cut at a word")
        check(psalm.cut(to: 26) == "The LORD is my shepherd…", "no comma or semicolon before the ellipsis")

        print(Faces.found)
        for (day, translation) in SAMPLES {
            guard let verse = verses.verse(day: day, in: translation) else {
                check(false, "\(day) has no verse in \(translation)")
                continue
            }
            let renderer = ImageRenderer(content: Sheet(verse: verse))
            renderer.scale = 2
            guard let drawn = renderer.cgImage,
                  let png = NSBitmapImageRep(cgImage: drawn).representation(using: .png, properties: [:])
            else {
                check(false, "\(day) could not be drawn")
                continue
            }
            try png.write(to: out.appendingPathComponent("widgets-\(day)-\(translation).png"))
            print("\(day) \(translation): \(verse.reference), \(verse.text.count) letters")
        }
    }
}

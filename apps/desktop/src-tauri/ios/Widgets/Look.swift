import CoreText
import Foundation
import SwiftUI

/// The colours of the app's dark page, worked out as `styles/app.css` does: warm ink at hue 85,
/// and the colour of the part of the Bible the verse is from. A widget is ink in light and dark.
enum Ink {
    /// A colour as CSS's `oklab()` holds it.
    private struct Lab {
        var l, a, b: Double

        /// From CSS's `oklch()`.
        init(_ lightness: Double, _ chroma: Double, _ hue: Double) {
            l = lightness
            a = chroma * cos(hue * .pi / 180)
            b = chroma * sin(hue * .pi / 180)
        }

        /// CSS's `color-mix(in oklab, self, other share)`.
        func mixed(_ other: Lab, _ share: Double) -> Lab {
            var mix = self
            mix.l += (other.l - l) * share
            mix.a += (other.a - a) * share
            mix.b += (other.b - b) * share
            return mix
        }

        var colour: Color {
            let long = pow(l + 0.3963377774 * a + 0.2158037573 * b, 3)
            let medium = pow(l - 0.1055613458 * a - 0.0638541728 * b, 3)
            let short = pow(l - 0.0894841775 * a - 1.2914855480 * b, 3)
            let light = [
                4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
                -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
                -0.0041960863 * long - 0.7034186147 * medium + 1.7076147010 * short,
            ].map { (channel: Double) -> Double in
                let within = min(max(channel, 0), 1)
                return within <= 0.0031308 ? 12.92 * within : 1.055 * pow(within, 1 / 2.4) - 0.055
            }
            return Color(.sRGB, red: light[0], green: light[1], blue: light[2])
        }
    }

    /// `--ground` of the Inset window in dark: the paper cast with the part's colour.
    static func ground(_ verse: Verse?) -> Color {
        let paper = Lab(0.15, 0.006, 85)
        guard let verse else { return paper.colour }
        return paper.mixed(Lab(0.15, 0.05, verse.hue), 0.24).colour
    }

    /// `--scripture-ink` in dark.
    static let words = Lab(0.88, 0.008, 85).colour

    /// `--accent` in dark.
    static func accent(_ verse: Verse) -> Color {
        Lab(0.8, verse.chroma, verse.hue).colour
    }
}

/// The app's own typefaces, from the same files (`@fontsource-variable`). Where a file cannot be
/// read, the system's serif and sans stand in.
enum Faces {
    // Weights as Core Text counts them: regular is 0, semibold 0.3.
    private static let serif = known("literata-latin-opsz-normal", weight: 0)
    private static let sans = known("inter-latin-wght-normal", weight: 0.3)

    /// The name of the typeface in a file at a weight, once this process can draw with it. A
    /// file holds a face for every weight it names, the lightest first.
    private static func known(_ file: String, weight: Double) -> String? {
        guard let url = Verses.folder?.appendingPathComponent("\(file).woff2") else { return nil }
        // Refused when the Info.plist's list has already made it known, which is as good.
        _ = CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        let faces = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor] ?? []
        func off(_ face: CTFontDescriptor) -> Double {
            let traits = CTFontDescriptorCopyAttribute(face, kCTFontTraitsAttribute) as? [String: Any]
            return abs((traits?[kCTFontWeightTrait as String] as? Double ?? 0) - weight)
        }
        guard let nearest = faces.min(by: { off($0) < off($1) }),
              let name = CTFontDescriptorCopyAttribute(nearest, kCTFontNameAttribute) as? String,
              // Asked for a name it does not know, Core Text answers with another typeface.
              CTFontCopyPostScriptName(CTFontCreateWithName(name as CFString, 12, nil)) as String == name
        else { return nil }
        return name
    }

    /// Literata, for Scripture.
    static func scripture(_ size: CGFloat) -> Font {
        serif.map { Font.custom($0, fixedSize: size) } ?? Font.system(size: size, design: .serif)
    }

    /// Inter at 600, for the small spaced capitals of a label.
    static func caps(_ size: CGFloat) -> Font {
        sans.map { Font.custom($0, fixedSize: size) } ?? Font.system(size: size, weight: .semibold)
    }

    /// Which typefaces were found, for the pictures' log.
    static var found: String {
        "Scripture in \(serif ?? "the system's serif"), labels in \(sans ?? "the system's sans")"
    }
}

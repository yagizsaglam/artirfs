import Foundation
import Vision
import AppKit

let args = Array(CommandLine.arguments.dropFirst())
if args.isEmpty {
    FileHandle.standardError.write("usage: artirfs-see <image> [image...]\n".data(using: .utf8)!)
    exit(1)
}

for path in args {
    guard FileManager.default.fileExists(atPath: path) else {
        FileHandle.standardError.write("SEE_ERROR: file not found: \(path)\n".data(using: .utf8)!)
        continue
    }
    guard let img = NSImage(contentsOfFile: path),
          let tiff = img.tiffRepresentation,
          let rep = NSBitmapImageRep(data: tiff),
          let cg = rep.cgImage else {
        FileHandle.standardError.write("SEE_ERROR: cannot decode: \(path)\n".data(using: .utf8)!)
        continue
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    let handler = VNImageRequestHandler(cgImage: cg, options: [:])
    do {
        try handler.perform([request])
        let results = request.results ?? []
        if results.isEmpty {
            print("SEE_EMPTY: no text found")
        }
        for obs in results {
            if let c = obs.topCandidates(1).first {
                print(c.string)
            }
        }
    } catch {
        FileHandle.standardError.write("SEE_ERROR: \(error.localizedDescription)\n".data(using: .utf8)!)
    }
}

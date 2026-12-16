import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

guard CommandLine.arguments.count == 3 else {
	print("usage: make-glyph.swift <source.png> <out.png>")
	exit(1)
}

let srcURL = URL(fileURLWithPath: CommandLine.arguments[1])
let dstURL = URL(fileURLWithPath: CommandLine.arguments[2])

guard
	let source = CGImageSourceCreateWithURL(srcURL as CFURL, nil),
	let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
else {
	print("cannot read \(srcURL.path)")
	exit(1)
}

let width = image.width
let height = image.height
let bytesPerRow = width * 4
let colorSpace = CGColorSpaceCreateDeviceRGB()
let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue

let input = UnsafeMutablePointer<UInt8>.allocate(capacity: height * bytesPerRow)
input.initialize(repeating: 0, count: height * bytesPerRow)
defer { input.deallocate() }

guard
	let inputContext = CGContext(
		data: input,
		width: width,
		height: height,
		bitsPerComponent: 8,
		bytesPerRow: bytesPerRow,
		space: colorSpace,
		bitmapInfo: bitmapInfo
	)
else {
	print("cannot create input bitmap")
	exit(1)
}
inputContext.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))

func luminance(_ offset: Int) -> Double {
	let r = Double(input[offset])
	let g = Double(input[offset + 1])
	let b = Double(input[offset + 2])
	return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

let paper = luminance(0)
let span = max(0.2, 1 - paper)

let output = UnsafeMutablePointer<UInt8>.allocate(capacity: height * bytesPerRow)
output.initialize(repeating: 0, count: height * bytesPerRow)
defer { output.deallocate() }

for offset in stride(from: 0, to: height * bytesPerRow, by: 4) {
	let raw = max(0, (1 - luminance(offset)) / span)
	let alpha = UInt8(max(0, min(1, pow(raw, 0.85))) * 255)
	output[offset] = 0
	output[offset + 1] = 0
	output[offset + 2] = 0
	output[offset + 3] = alpha
}

guard
	let outputContext = CGContext(
		data: output,
		width: width,
		height: height,
		bitsPerComponent: 8,
		bytesPerRow: bytesPerRow,
		space: colorSpace,
		bitmapInfo: bitmapInfo
	),
	let glyph = outputContext.makeImage(),
	let dest = CGImageDestinationCreateWithURL(dstURL as CFURL, UTType.png.identifier as CFString, 1, nil)
else {
	print("cannot create output bitmap")
	exit(1)
}
CGImageDestinationAddImage(dest, glyph, nil)

guard CGImageDestinationFinalize(dest) else {
	print("cannot write png")
	exit(1)
}
print("glyph written: \(dstURL.path) \(width)x\(height)")

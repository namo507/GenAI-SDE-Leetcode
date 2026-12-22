// Draws an app icon in every size macOS asks for: make-icon <artwork.svg> <folder.iconset>
// The artwork fills Apple's icon shape: an 824-point rounded square on a 1024-point canvas, with a soft shadow.
import AppKit
import SwiftUI

let artwork = NSImage(contentsOf: URL(filePath: CommandLine.arguments[1]))!
let folder = URL(filePath: CommandLine.arguments[2])
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

func png(pixels: Int) -> Data {
  let bitmap = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
  let context = NSGraphicsContext.current!.cgContext
  context.interpolationQuality = .high
  context.scaleBy(x: CGFloat(pixels) / 1024, y: CGFloat(pixels) / 1024)
  let tile = CGRect(x: 100, y: 100, width: 824, height: 824)
  let shape = Path(roundedRect: tile, cornerRadius: 185.4, style: .continuous).cgPath
  context.saveGState()
  context.setShadow(offset: CGSize(width: 0, height: -10 * CGFloat(pixels) / 1024), blur: 24 * CGFloat(pixels) / 1024, color: CGColor(gray: 0, alpha: 0.35))
  context.addPath(shape)
  context.fillPath()
  context.restoreGState()
  context.addPath(shape)
  context.clip()
  artwork.draw(in: tile)
  return bitmap.representation(using: .png, properties: [:])!
}

for size in [16, 32, 128, 256, 512] {
  try png(pixels: size).write(to: folder.appending(path: "icon_\(size)x\(size).png"))
  try png(pixels: size * 2).write(to: folder.appending(path: "icon_\(size)x\(size)@2x.png"))
}

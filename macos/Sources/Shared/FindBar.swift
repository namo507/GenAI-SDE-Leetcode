import AppKit
import WebKit

/// The strip under the title bar for finding text on the page.
@MainActor
final class FindBar: NSTitlebarAccessoryViewController, NSSearchFieldDelegate {
  private let webView: WKWebView
  let field = NSSearchField()
  let status = NSTextField(labelWithString: "")

  init(webView: WKWebView) {
    self.webView = webView
    super.init(nibName: nil, bundle: nil)
    layoutAttribute = .bottom
    isHidden = true
  }

  required init?(coder: NSCoder) { fatalError("FindBar is created in code") }

  override func loadView() {
    field.placeholderString = "Find on this page"
    field.delegate = self
    field.widthAnchor.constraint(equalToConstant: 260).isActive = true
    status.textColor = .secondaryLabelColor
    status.font = .systemFont(ofSize: NSFont.smallSystemFontSize)
    let row = NSStackView(views: [
      status, field,
      button("chevron.left", "Find Previous", #selector(findPrevious)),
      button("chevron.right", "Find Next", #selector(findNext)),
      NSButton(title: "Done", target: self, action: #selector(close)),
    ])
    row.edgeInsets = NSEdgeInsets(top: 5, left: 12, bottom: 5, right: 12)
    let bar = NSView(frame: NSRect(x: 0, y: 0, width: 600, height: 36))
    row.translatesAutoresizingMaskIntoConstraints = false
    bar.addSubview(row)
    NSLayoutConstraint.activate([
      row.trailingAnchor.constraint(equalTo: bar.trailingAnchor),
      row.leadingAnchor.constraint(greaterThanOrEqualTo: bar.leadingAnchor),
      row.centerYAnchor.constraint(equalTo: bar.centerYAnchor),
      bar.heightAnchor.constraint(equalToConstant: 36),
    ])
    view = bar
  }

  private func button(_ symbol: String, _ label: String, _ action: Selector) -> NSButton {
    let button = NSButton(image: NSImage(systemSymbolName: symbol, accessibilityDescription: label)!, target: self, action: action)
    button.toolTip = label
    return button
  }

  func open() {
    isHidden = false
    view.window?.makeFirstResponder(field)
    field.selectText(nil)
  }

  @objc func close() {
    isHidden = true
    status.stringValue = ""
    webView.window?.makeFirstResponder(webView)
  }

  @objc func findNext() { find(backwards: false) }
  @objc func findPrevious() { find(backwards: true) }

  private func find(backwards: Bool) {
    let text = field.stringValue
    guard !text.isEmpty else {
      status.stringValue = ""
      return
    }
    let options = WKFindConfiguration()
    options.backwards = backwards
    options.wraps = true
    options.caseSensitive = false
    webView.find(text, configuration: options) { [weak self] result in
      guard let self, self.field.stringValue == text else { return }
      self.status.stringValue = result.matchFound ? "" : "Not found"
    }
  }

  func controlTextDidChange(_ notification: Notification) { find(backwards: false) }

  func control(_ control: NSControl, textView: NSTextView, doCommandBy command: Selector) -> Bool {
    switch command {
    case #selector(NSResponder.insertNewline(_:)):
      find(backwards: NSApp.currentEvent?.modifierFlags.contains(.shift) == true)
    case #selector(NSResponder.cancelOperation(_:)):
      close()
    default:
      return false
    }
    return true
  }
}

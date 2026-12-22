import Foundation

/// JavaScript that runs before each page's own code and connects it to the Mac:
/// saves to the save file, printing, downloads and the window's colors.
enum PageScript {
  /// `saved` is passed for the first page after launch or a restore, which is when the two copies are compared.
  static func source(savedKeys: [String], saved: SaveFile.Contents?) -> String {
    struct Config: Encodable {
      let savedKeys: [String]
      let revision: Int?
      let values: [String: String]?
    }
    let config = try! JSONEncoder().encode(Config(savedKeys: savedKeys, revision: saved?.revision, values: saved?.values))
    // U+2028 and U+2029 are fine inside modern JavaScript strings, so JSON can be placed in the code as is.
    return "(" + body + ")(" + String(decoding: config, as: UTF8.self) + ");"
  }

  private static let body = #"""
  (config) => {
    "use strict";
    const channel = window.webkit?.messageHandlers?.shell;
    if (!channel || window.top !== window) return;
    const post = (message) => channel.postMessage(message);

    /* ---- Saved work: localStorage changes also go to the save file ---- */
    const REVISION = "mac.revision";
    const store = window.localStorage;
    const { getItem, setItem, removeItem, clear } = Storage.prototype;
    const isWork = (key) => config.savedKeys.some((prefix) => key.startsWith(prefix));
    // Values larger than WebKit's quota stay in memory here. The save file holds them for the next launch.
    const oversized = new Map();
    const read = (key) => (oversized.has(key) ? oversized.get(key) : getItem.call(store, key));
    const put = (key, value) => {
      try {
        setItem.call(store, key, value);
        oversized.delete(key);
      } catch {
        removeItem.call(store, key);
        oversized.set(key, value);
      }
    };
    const drop = (key) => {
      oversized.delete(key);
      removeItem.call(store, key);
    };
    const workKeys = () => [...new Set([...Object.keys(store), ...oversized.keys()])].filter(isWork);
    const revision = () => Number(read(REVISION)) || 0;
    const nextRevision = () => {
      const next = revision() + 1;
      put(REVISION, String(next));
      return next;
    };

    if (config.values) {
      if (config.revision >= revision()) {
        for (const key of workKeys()) if (!(key in config.values)) drop(key);
        for (const [key, value] of Object.entries(config.values)) put(key, value);
        put(REVISION, String(config.revision));
      } else {
        post({ kind: "merge", revision: revision(), values: Object.fromEntries(workKeys().map((key) => [key, read(key)])) });
      }
    }

    Storage.prototype.getItem = function (key) {
      return this === store ? read(String(key)) : getItem.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (this !== store || !isWork(String(key))) return setItem.call(this, key, value);
      put(String(key), String(value));
      post({ kind: "set", key: String(key), value: String(value), revision: nextRevision() });
    };
    Storage.prototype.removeItem = function (key) {
      if (this !== store || !isWork(String(key))) return removeItem.call(this, key);
      drop(String(key));
      post({ kind: "set", key: String(key), value: null, revision: nextRevision() });
    };
    Storage.prototype.clear = function () {
      if (this !== store) return clear.call(this);
      for (const key of workKeys()) this.removeItem(key);
      for (const key of Object.keys(store)) if (key !== REVISION) removeItem.call(store, key);
    };

    /* ---- Printing and downloads ---- */
    window.print = () => post({ kind: "print" });
    // Pages free a download's data right after the click, before WebKit has read it.
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => void setTimeout(revoke, 60_000, url);

    /* ---- Window colors follow the page's theme ---- */
    const root = document.documentElement;
    const report = () => {
      if (document.body) post({ kind: "look", theme: root.dataset.theme ?? "", background: getComputedStyle(document.body).backgroundColor });
    };
    new MutationObserver(report).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", report);
    document.addEventListener("DOMContentLoaded", report);
    window.addEventListener("load", report);
  }
  """#
}

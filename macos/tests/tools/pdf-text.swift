// Prints the text of a PDF: swift pdf-text.swift file.pdf
import PDFKit
print(PDFDocument(url: URL(filePath: CommandLine.arguments[1]))?.string ?? "")

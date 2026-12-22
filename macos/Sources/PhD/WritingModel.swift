import FoundationModels

/// Apple's language model that runs on this Mac. It needs no account or key, and the text stays here.
enum WritingModel {
  static var isAvailable: Bool { SystemLanguageModel.default.isAvailable }

  static func answer(_ prompt: String, instructions: String) async throws -> String {
    // Made for editing text the person already has, so ordinary academic topics are not refused.
    let model = SystemLanguageModel(guardrails: .permissiveContentTransformations)
    let session = LanguageModelSession(model: model, instructions: instructions)
    return try await session.respond(to: prompt, options: GenerationOptions(temperature: 0.2)).content
  }
}

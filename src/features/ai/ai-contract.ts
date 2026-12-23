export interface AiHistoryMessage {
  readonly role: "user" | "assistant";
  readonly content: string;
}

export interface AiReference {
  readonly type: "batch";
  readonly id: string;
  readonly batchRef: string;
  readonly title: string;
  readonly href: string;
}

export interface AiChatResponse {
  readonly reply: string;
  readonly references: readonly AiReference[];
}

export function buildAiHistory(
  history: readonly AiHistoryMessage[],
  maxTurns = 12,
): AiHistoryMessage[] {
  const trimmed = history
    .filter((item) => item.role === "user" || item.role === "assistant")
    .map((item) => ({ role: item.role, content: item.content.trim() }))
    .filter((item) => item.content.length > 0 && item.content.length <= 2_000)
    .slice(-maxTurns);

  const alternating: AiHistoryMessage[] = [];
  for (const item of trimmed) {
    if (alternating.length === 0 || alternating[alternating.length - 1].role !== item.role) {
      alternating.push(item);
    }
  }
  let total = alternating.reduce((sum, item) => sum + item.content.length, 0);
  while (alternating.length > 0 && total > 8_000) {
    const removed = alternating.shift();
    if (removed) total -= removed.content.length;
  }
  return [...alternating];
}

export function parseAiChatResponse(value: unknown): AiChatResponse {
  if (typeof value !== "object" || value === null) throw new TypeError("Invalid AI response.");
  const envelope = value as Record<string, unknown>;
  if (envelope.success !== true || typeof envelope.data !== "object" || envelope.data === null) {
    throw new TypeError("Invalid AI response envelope.");
  }
  const data = envelope.data as Record<string, unknown>;
  if (typeof data.reply !== "string" || data.reply.trim().length === 0 || !Array.isArray(data.references)) {
    throw new TypeError("Invalid AI response data.");
  }
  const references: AiReference[] = [];
  for (const candidate of data.references) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const ref = candidate as Record<string, unknown>;
    if (
      ref.type !== "batch" ||
      typeof ref.id !== "string" ||
      !/^[a-f\d]{24}$/i.test(ref.id) ||
      typeof ref.batchRef !== "string" ||
      typeof ref.title !== "string" ||
      typeof ref.href !== "string"
    ) {
      continue;
    }
    if (ref.href !== `/batches/${ref.id}`) continue;
    references.push({
      type: "batch",
      id: ref.id,
      batchRef: ref.batchRef,
      title: ref.title,
      href: ref.href,
    });
  }
  return { reply: data.reply.trim(), references };
}

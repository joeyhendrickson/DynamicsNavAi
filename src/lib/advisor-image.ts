import { generateText } from "ai";
import { visionModel } from "./ai";
import { resolveImageMimeType } from "./extract-image";

const ADVISOR_VISION_PROMPT = `You are helping a Renaissance Services (RSI) staff member who uses Microsoft Dynamics 365 Business Central.

They attached a photo (screenshot, whiteboard, document, error dialog, Power Automate screen, etc.).

Describe what you see in detail:
- All readable text (errors, field labels, values, URLs, flow action names)
- Which app or screen it appears to be (Business Central, Power Automate, Outlook, Excel, etc.)
- What process or problem the image suggests
- Anything ambiguous — say what you cannot read

Be factual and concise. Use markdown sections:

## Visible text
## Screen / context
## Likely question or issue`;

export async function interpretAdvisorImage(
  buffer: Buffer,
  filename: string,
  mimeType?: string
): Promise<string> {
  const mediaType = resolveImageMimeType(filename, mimeType);

  const { text } = await generateText({
    model: visionModel(),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: ADVISOR_VISION_PROMPT },
          { type: "image", image: buffer, mediaType },
        ],
      },
    ],
  });

  const trimmed = text.trim();
  if (!trimmed) {
    return "The image could not be interpreted (no description returned).";
  }
  return trimmed;
}

export function buildAdvisorTurnFromImage(
  userText: string,
  interpretations: { filename: string; interpretation: string }[]
): string {
  const parts: string[] = [];
  if (userText.trim()) {
    parts.push(userText.trim());
  }
  if (interpretations.length > 0) {
    const blocks = interpretations.map(
      (item) => `### ${item.filename}\n${item.interpretation}`
    );
    parts.push(
      ["**Attached photo(s) — contextual interpretation:**", ...blocks].join("\n\n")
    );
  }
  return parts.join("\n\n") || "Please advise based on the attached photo(s).";
}

export function buildUserMessageForStorage(
  userText: string,
  imageMarkdownParts: string[]
): string {
  const parts = [...imageMarkdownParts];
  if (userText.trim()) {
    parts.push(userText.trim());
  }
  if (parts.length === 0) {
    return "Shared a photo with the advisor.";
  }
  return parts.join("\n\n");
}

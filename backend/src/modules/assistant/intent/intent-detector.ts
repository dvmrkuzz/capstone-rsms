export type AssistantIntent = 'tracking' | 'document_request' | 'general';

export interface DetectedIntent {
  type: AssistantIntent;
  trackingNumber?: string;
}

const TRACKING_CODE_REGEX = /RSMS-\d{8}-\d{4}/i;

// The phrase patterns run on the message with every run of whitespace
// collapsed to one space (see normalizeSpaces), so they can use a literal
// space instead of nested \s+ quantifiers, which risk catastrophic
// backtracking (ReDoS).
const TRACKING_PHRASE_REGEX =
  /\b(where(?:'s|s| is)? my (document|request|dtr|tor|transcript)|track(ing)? (my )?(request|document)|status of my request|nasaan na (ang )?(request|dokumento))\b/i;

const DOCUMENT_REQUEST_REGEX =
  /\b(how (do|can) i (request|get|apply for)|i (want|need) to request|request (?:(?:a|an|for) )?(document|transcript|tor|copy|certificate|diploma|good moral)|paano mag[- ]?request)\b/i;

function normalizeSpaces(text: string): string {
  return text.replace(/\s+/g, ' ');
}

export function detectIntent(message: string): DetectedIntent {
  const trackingMatch = message.match(TRACKING_CODE_REGEX);
  if (trackingMatch) {
    return { type: 'tracking', trackingNumber: trackingMatch[0].toUpperCase() };
  }

  const text = normalizeSpaces(message);

  if (TRACKING_PHRASE_REGEX.test(text)) {
    return { type: 'tracking' };
  }

  if (DOCUMENT_REQUEST_REGEX.test(text)) {
    return { type: 'document_request' };
  }

  return { type: 'general' };
}

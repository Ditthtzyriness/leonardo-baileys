export function safeJsonParse(input, fallback = null) { try { return JSON.parse(input); } catch { return fallback; } }
export function safeJsonStringify(value, fallback = null) { try { return JSON.stringify(value); } catch { return fallback; } }

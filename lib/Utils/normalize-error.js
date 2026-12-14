export function normalizeError(error) {
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack, cause: error.cause };
  return { name: 'NonErrorThrown', message: String(error) };
}

export function parseJsonResponse<T>(raw: string): T {
  const content = raw.trim();

  if (!content) {
    throw new Error("The model returned an empty response.");
  }

  const fencedMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? content;

  try {
    return JSON.parse(candidate) as T;
  } catch (error) {
    throw new Error(`Failed to parse model JSON response: ${(error as Error).message}`);
  }
}

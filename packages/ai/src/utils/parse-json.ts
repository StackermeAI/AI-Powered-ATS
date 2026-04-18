import { AiResponseFormatError } from "../errors/openai.error";

type ParseJsonResponseOptions = {
  operation?: string;
};

export function parseJsonResponse<T>(raw: string, options: ParseJsonResponseOptions = {}): T {
  const content = raw.trim();
  const operationLabel = options.operation ? ` for ${options.operation}` : "";

  if (!content) {
    throw new AiResponseFormatError(`The model returned an empty response${operationLabel}.`, {
      operation: options.operation,
    });
  }

  const fencedMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch?.[1]?.trim() ?? content;

  try {
    return JSON.parse(candidate) as T;
  } catch (error) {
    throw new AiResponseFormatError(
      `Failed to parse model JSON response${operationLabel}: ${(error as Error).message}`,
      {
        cause: error,
        operation: options.operation,
      },
    );
  }
}

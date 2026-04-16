export function getApiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001/api";
}

export async function apiClient<T>(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init);

  if (!response.ok) {
    let errorMessage = `API request failed with status ${response.status}`;

    try {
      const errorBody = (await response.json()) as { message?: string | string[] };

      if (Array.isArray(errorBody.message)) {
        errorMessage = errorBody.message.join(", ");
      } else if (typeof errorBody.message === "string") {
        errorMessage = errorBody.message;
      }
    } catch {
      // Fall back to the default message when the response body is not JSON.
    }

    throw new Error(errorMessage);
  }

  return (await response.json()) as T;
}

export function getApiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:3001/api";
}

function getCookieValue(name: string) {
  if (typeof document === "undefined") {
    return null;
  }

  const cookie = document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${name}=`));

  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null;
}

function normalizeRequestInit(init?: RequestInit): RequestInit {
  const nextInit: RequestInit = {
    ...init,
    credentials: init?.credentials ?? "include",
  };
  const headers = new Headers(init?.headers);
  const method = nextInit.method?.toUpperCase() ?? "GET";

  if (headers.get("Authorization") === "Bearer cookie-session") {
    headers.delete("Authorization");
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && !headers.has("X-CSRF-Token")) {
    const csrfToken = getCookieValue("ats_csrf");

    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  nextInit.headers = headers;

  return nextInit;
}

export async function apiClient<T>(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, normalizeRequestInit(init));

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

function resolveApiErrorMessage(status: number, responseText: string) {
  let errorMessage = `API request failed with status ${status}`;

  try {
    const errorBody = JSON.parse(responseText) as { message?: string | string[] };

    if (Array.isArray(errorBody.message)) {
      errorMessage = errorBody.message.join(", ");
    } else if (typeof errorBody.message === "string") {
      errorMessage = errorBody.message;
    }
  } catch {
    // Fall back to the default message when the response body is not JSON.
  }

  return errorMessage;
}

export function uploadFileWithProgress<T>(
  url: string,
  formData: FormData,
  onProgress?: (progressPercent: number) => void,
) {
  return new Promise<T>((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open("POST", url);
    request.withCredentials = true;

    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) {
        return;
      }

      const progressPercent = Math.round((event.loaded / event.total) * 100);
      onProgress?.(progressPercent);
    });

    request.addEventListener("load", () => {
      const responseText = request.responseText ?? "";

      if (request.status < 200 || request.status >= 300) {
        reject(new Error(resolveApiErrorMessage(request.status, responseText)));
        return;
      }

      try {
        resolve(JSON.parse(responseText) as T);
      } catch {
        reject(new Error("Upload completed, but the server returned an invalid response."));
      }
    });

    request.addEventListener("error", () => {
      reject(new Error("We could not upload the file right now."));
    });

    request.addEventListener("abort", () => {
      reject(new Error("The upload was cancelled before it finished."));
    });

    request.send(formData);
  });
}

export function uploadBinaryWithProgress(
  url: string,
  body: Blob,
  options?: {
    withCredentials?: boolean;
    headers?: Record<string, string>;
    method?: string;
    onProgress?: (progressPercent: number) => void;
  },
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open(options?.method ?? "PUT", url);
    request.withCredentials = options?.withCredentials ?? false;

    Object.entries(options?.headers ?? {}).forEach(([key, value]) => {
      request.setRequestHeader(key, value);
    });

    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) {
        return;
      }

      const progressPercent = Math.round((event.loaded / event.total) * 100);
      options?.onProgress?.(progressPercent);
    });

    request.addEventListener("load", () => {
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(resolveApiErrorMessage(request.status, request.responseText ?? "")));
        return;
      }

      resolve();
    });

    request.addEventListener("error", () => {
      reject(new Error("We could not upload the file right now."));
    });

    request.addEventListener("abort", () => {
      reject(new Error("The upload was cancelled before it finished."));
    });

    request.send(body);
  });
}

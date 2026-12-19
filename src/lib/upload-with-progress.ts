import { API_BASE_URL } from "@/redux/api/baseApi";

/** Shaped like an RTK Query error, so `extractErrorMessage` reads it as usual. */
export type UploadError = { status: number | "FETCH_ERROR" | "ABORTED"; data?: unknown };

export type UploadHandle<T> = { promise: Promise<T>; abort: () => void };

/**
 * Send a multipart form to the API and report how much has gone up.
 *
 * `fetch` cannot tell how far an upload has got, so a 15 MB PDF on a slow
 * phone would show a spinner with no end in sight. XMLHttpRequest can.
 */
export function uploadWithProgress<T>({
  method,
  path,
  form,
  token,
  onProgress,
}: {
  method: "POST" | "PATCH";
  path: string;
  form: FormData;
  token: string | null;
  onProgress: (percent: number) => void;
}): UploadHandle<T> {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open(method, `${API_BASE_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}`);
    if (token) xhr.setRequestHeader("Authorization", `Token ${token}`);
    xhr.setRequestHeader("Accept", "application/json");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.onload = () => {
      let data: unknown = xhr.responseText;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        // Not JSON (a proxy error page, say): keep the text for the message.
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve(data as T);
      } else {
        reject({ status: xhr.status, data } satisfies UploadError);
      }
    };
    xhr.onerror = () => reject({ status: "FETCH_ERROR" } satisfies UploadError);
    xhr.onabort = () => reject({ status: "ABORTED" } satisfies UploadError);
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}

/**
 * Sends a file to a signed storage address with progress, which fetch cannot
 * report for uploads. Rejects on any failure, so the form can offer a retry.
 */
export function uploadWithProgress(
  url: string,
  blob: Blob,
  type: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("content-type", type);
    request.setRequestHeader("x-upsert", "false");
    // Slow mobile data can take a while; a stalled upload should not hang forever.
    request.timeout = 120_000;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error(`Upload refused (${request.status})`));
    request.onerror = () => reject(new Error("Upload failed"));
    request.ontimeout = () => reject(new Error("Upload timed out"));
    request.onabort = () => reject(new Error("Upload stopped"));
    request.send(blob);
  });
}

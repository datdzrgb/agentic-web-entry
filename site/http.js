export async function readJsonLimited(response, limit) {
  const error = () => new Error("JSON response exceeds " + limit + " bytes");
  if (!response.body) throw new Error("Missing JSON response body");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let bytes = 0;
  try {
    if (Number(response.headers.get("Content-Length")) > limit) throw error();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > limit) throw error();
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

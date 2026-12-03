export async function readTextStream(
  response: Response,
  onText: (text: string) => void,
) {
  if (!response.ok) {
    throw new Error((await response.text()) || "Request failed.");
  }
  if (!response.body) throw new Error("The server did not return a stream.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      onText(text);
    }
    text += decoder.decode();
    onText(text);
    return text.trim();
  } catch (error) {
    reader.releaseLock();
    throw error;
  }
}

export async function postTextStream(
  url: string,
  body: object,
  signal: AbortSignal,
  onText: (text: string) => void,
) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  return readTextStream(response, onText);
}

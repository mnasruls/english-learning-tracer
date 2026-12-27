import "server-only";

function settings() {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  return key && region && /^[a-z0-9]+$/.test(region) ? { key, region } : undefined;
}

export const speechConfigured = () => settings() !== undefined;

/** A token that works for about 10 minutes, so the browser never sees the key. */
export async function issueToken() {
  const s = settings();
  if (!s) throw new Error("Azure Speech is not configured");
  const response = await fetch(`https://${s.region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": s.key },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Azure token request failed: ${response.status}`);
  return { token: await response.text(), region: s.region };
}

const escapeXml = (text: string) =>
  text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/** Text to speech, as MP3. */
export async function synthesize(text: string, slow: boolean) {
  const s = settings();
  if (!s) throw new Error("Azure Speech is not configured");
  const response = await fetch(`https://${s.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": s.key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "english-tracker",
    },
    body: `<speak version="1.0" xml:lang="en-US"><voice name="en-US-JennyNeural"><prosody rate="${slow ? "-35%" : "0%"}">${escapeXml(text)}</prosody></voice></speak>`,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Azure voice request failed: ${response.status}`);
  return response.arrayBuffer();
}

"use client";

import { parseAzureResult, type SpokenItem } from "./pronunciation";

export const MAX_SECONDS = 30;

export class RecordingError extends Error {}

async function openRecognizer() {
  const response = await fetch("/api/speech/token", { method: "POST" });
  const body = await response.json();
  if (!response.ok) throw new RecordingError(body.error);
  const sdk = await import("microsoft-cognitiveservices-speech-sdk");
  const config = sdk.SpeechConfig.fromAuthorizationToken(body.token, body.region);
  config.speechRecognitionLanguage = "en-US";
  const recognizer = new sdk.SpeechRecognizer(config, sdk.AudioConfig.fromDefaultMicrophoneInput());
  return { sdk, recognizer };
}

/** Asks for the microphone first, so a refusal gives a clear message and costs nothing. */
async function checkMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new RecordingError("This browser cannot record here. The page must be opened with https.");
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
  } catch {
    throw new RecordingError("The microphone is blocked. Allow it in your browser settings, then try again.");
  }
}

/** Records until the speaker pauses. `onReady` runs when the microphone is really listening. */
async function recognize(referenceText: string, onReady: () => void) {
  await checkMicrophone();
  const { sdk, recognizer } = await openRecognizer();
  const assessment = new sdk.PronunciationAssessmentConfig(
    referenceText,
    sdk.PronunciationAssessmentGradingSystem.HundredMark,
    sdk.PronunciationAssessmentGranularity.Phoneme,
    // Skipped words can only be found when we know what should be said.
    referenceText !== "",
  );
  assessment.phonemeAlphabet = "IPA";
  assessment.applyTo(recognizer);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    recognizer.sessionStarted = onReady;
    const result = await Promise.race([
      new Promise<import("microsoft-cognitiveservices-speech-sdk").SpeechRecognitionResult>((resolve, reject) =>
        recognizer.recognizeOnceAsync(resolve, reject),
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new RecordingError(`Recordings stop after ${MAX_SECONDS} seconds. Try a shorter one.`)),
          MAX_SECONDS * 1000,
        );
      }),
    ]);
    if (result.reason === sdk.ResultReason.NoMatch) {
      throw new RecordingError("No speech was heard. Move closer to the microphone and try again.");
    }
    if (result.reason !== sdk.ResultReason.RecognizedSpeech) {
      console.error(result.errorDetails);
      throw new RecordingError("The connection to the speech service was lost. Try again.");
    }
    return {
      text: result.text,
      json: result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult),
    };
  } catch (error) {
    if (error instanceof RecordingError) throw error;
    console.error(error);
    throw new RecordingError("The recording failed. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
    recognizer.close();
  }
}

export async function recordPronunciation(text: string, onReady: () => void): Promise<SpokenItem> {
  const { json } = await recognize(text, onReady);
  return parseAzureResult(json, text);
}

/** Free speech: what was said, plus its pronunciation scores. */
export async function recordSpeech(onReady: () => void): Promise<SpokenItem> {
  const { text, json } = await recognize("", onReady);
  if (!text.trim()) throw new RecordingError("No speech was heard. Try again.");
  return { ...parseAzureResult(json, text), completeness: 100 };
}

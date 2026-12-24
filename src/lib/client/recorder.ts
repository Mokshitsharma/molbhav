export type MicError = "denied" | "no_mic" | "unsupported";

export interface Recording {
  /** Ends the recording. `spoke` is false when only silence was picked up. */
  stop(): Promise<{ audio: Blob; spoke: boolean }>;
  cancel(): void;
}

const MAX_MS = 25_000; // Saaras REST takes up to 30 s.
const PAUSE_MS = 1_500; // Silence after speech that ends the turn.
const NOTHING_MS = 7_000; // Give up if nobody speaks.
const SPEECH_RMS = 0.012;

export async function startRecording(onAutoStop: () => void): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw "unsupported" satisfies MicError;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : "";
    throw (name === "NotFoundError" || name === "NotReadableError" ? "no_mic" : "denied") satisfies MicError;
  }

  const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();

  const ctx = new AudioContext();
  void ctx.resume();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Float32Array(analyser.fftSize);

  const began = performance.now();
  let lastSpeech = 0;
  let measured = false;
  const timer = setInterval(() => {
    const now = performance.now();
    if (ctx.state === "running") {
      measured = true;
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((sum, x) => sum + x * x, 0) / buf.length);
      if (rms > SPEECH_RMS) lastSpeech = now;
    }
    const paused = lastSpeech > 0 && now - lastSpeech > PAUSE_MS;
    const nothing = measured && lastSpeech === 0 && now - began > NOTHING_MS;
    if (paused || nothing || now - began > MAX_MS) {
      clearInterval(timer);
      onAutoStop();
    }
  }, 100);

  const release = () => {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close().catch(() => {});
  };

  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () => {
          release();
          // If the level could not be measured, let the speech model decide.
          resolve({ audio: new Blob(chunks, { type: rec.mimeType }), spoke: !measured || lastSpeech > 0 });
        };
        if (rec.state === "inactive") rec.onstop(new Event("stop"));
        else rec.stop();
      }),
    cancel: () => {
      if (rec.state !== "inactive") rec.stop();
      release();
    },
  };
}

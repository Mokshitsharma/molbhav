export type MicError = "denied" | "no_mic" | "unsupported";

export interface Recording {
  /** Ends the recording. `spoke` is false when only silence was picked up. */
  stop(): Promise<{ audio: Blob; spoke: boolean; lastWordAt: number }>;
  cancel(): void;
}

/** Work on the reply during a pause, before we are sure the turn is over. */
export interface EarlyStart {
  pause(audioSoFar: Blob): void;
  /** They kept talking, so whatever `pause` started is stale. */
  resume(): void;
  /** True once the reply is in and the sentence sounded finished. */
  settled(): boolean;
}

const MAX_MS = 25_000; // Saaras REST takes up to 30 s.
const PAUSE_MS = 1_500; // Silence after speech that always ends the turn.
const EARLY_MS = 450; // Silence after which the reply is started, just in case.
const SETTLED_MS = 900; // Silence that ends the turn if the sentence sounded finished.
const MAX_EARLY = 3; // Early starts per turn, to cap the cost of long hesitations.
const NOTHING_MS = 7_000; // Give up if nobody speaks.
const SPEECH_RMS = 0.012;

export async function startRecording(onAutoStop: () => void, early?: EarlyStart): Promise<Recording> {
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
  rec.start(100);

  const ctx = new AudioContext();
  void ctx.resume();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Float32Array(analyser.fftSize);

  const began = performance.now();
  let lastSpeech = 0;
  let measured = false;
  let started = false;
  let starts = 0;
  // An unfinished MP4 may not be readable; WebM and Ogg can be cut anywhere.
  const canCut = Boolean(type) && !type!.includes("mp4");
  const timer = setInterval(() => {
    const now = performance.now();
    if (ctx.state === "running") {
      measured = true;
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(buf.reduce((sum, x) => sum + x * x, 0) / buf.length);
      if (rms > SPEECH_RMS) {
        lastSpeech = now;
        if (started) early?.resume();
        started = false;
      }
    }
    const quiet = lastSpeech > 0 ? now - lastSpeech : 0;
    if (early && canCut && !started && quiet > EARLY_MS && starts < MAX_EARLY) {
      started = true;
      starts++;
      early.pause(new Blob(chunks, { type: rec.mimeType }));
    }
    const paused = quiet > PAUSE_MS || (started && quiet > SETTLED_MS && early!.settled());
    const nothing = measured && lastSpeech === 0 && now - began > NOTHING_MS;
    if (paused || nothing || now - began > MAX_MS) {
      clearInterval(timer);
      onAutoStop();
    }
  }, 50);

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
          resolve({ audio: new Blob(chunks, { type: rec.mimeType }), spoke: !measured || lastSpeech > 0, lastWordAt: lastSpeech || performance.now() });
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

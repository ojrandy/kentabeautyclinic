// Plays the rendered clips between views. Videos are made here rather than in
// React, so a clip loaded ahead can start the moment it is needed.

/** A clip that has not started this long after it was asked for is skipped. */
export const START_TIMEOUT = 300;

type Handlers = {
  /** The first frame is on screen. */
  onStart: () => void;
  /** The last frame is on screen and the video is paused on it. */
  onEnd: () => void;
  /** It could not play, or not soon enough. The caller cuts instead. */
  onFail: () => void;
};

const CLASS = "pointer-events-none absolute inset-0 size-full opacity-0";

export class ClipPlayer {
  private pool = new Map<string, HTMLVideoElement>();
  private playing: HTMLVideoElement | null = null;
  private cancelCurrent: (() => void) | null = null;

  constructor(private host: HTMLElement) {}

  private video(url: string) {
    const existing = this.pool.get(url);
    if (existing) return existing;
    const video = document.createElement("video");
    // Muted and inline, so phones and in-app browsers allow autoplay.
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("aria-hidden", "true");
    video.disablePictureInPicture = true;
    video.preload = "auto";
    video.className = CLASS;
    video.src = url;
    this.host.appendChild(video);
    this.pool.set(url, video);
    return video;
  }

  private drop(url: string) {
    const video = this.pool.get(url);
    if (!video || video === this.playing) return;
    video.removeAttribute("src");
    video.load();
    video.remove();
    this.pool.delete(url);
  }

  /** Loads these clips ahead and lets go of any other that is not playing. */
  keep(urls: string[]) {
    for (const url of [...this.pool.keys()])
      if (!urls.includes(url)) this.drop(url);
    for (const url of urls) this.video(url);
  }

  play(url: string, { onStart, onEnd, onFail }: Handlers) {
    this.stop();
    const video = this.video(url);
    this.playing = video;
    let started = false;
    let finished = false;

    const cleanup = () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(stallTimer);
      video.removeEventListener("playing", playing);
      video.removeEventListener("ended", ended);
      video.removeEventListener("error", fail);
    };
    const fail = () => {
      if (finished) return;
      finished = true;
      cleanup();
      video.pause();
      video.style.opacity = "0";
      this.cancelCurrent = null;
      onFail();
    };
    const reveal = () => {
      if (finished) return;
      video.style.opacity = "1";
      onStart();
    };
    const playing = () => {
      if (started) return;
      started = true;
      window.clearTimeout(startTimer);
      // Reveal on the first painted frame, so nothing blank shows between.
      if ("requestVideoFrameCallback" in video)
        video.requestVideoFrameCallback(reveal);
      else reveal();
      // A clip that stalls midway is abandoned too.
      const length = Number.isFinite(video.duration) ? video.duration : 1.5;
      stallTimer = window.setTimeout(fail, length * 1000 + 1500);
    };
    const ended = () => {
      if (finished) return;
      finished = true;
      cleanup();
      this.cancelCurrent = null;
      onEnd();
    };

    const startTimer = window.setTimeout(() => {
      if (!started) fail();
    }, START_TIMEOUT);
    let stallTimer = 0;
    video.addEventListener("playing", playing);
    video.addEventListener("ended", ended);
    video.addEventListener("error", fail);
    try {
      video.currentTime = 0;
    } catch {
      // Not seekable yet; it starts at zero anyway.
    }
    video.play().catch(fail);
    this.cancelCurrent = () => {
      if (finished) return;
      finished = true;
      cleanup();
      video.pause();
    };
  }

  /** Hides the finished clip once the still under it shows the same frame. */
  hide() {
    if (this.playing) this.playing.style.opacity = "0";
    this.playing = null;
  }

  /** Abandons the clip in progress without calling its handlers. */
  stop() {
    this.cancelCurrent?.();
    this.cancelCurrent = null;
    this.hide();
  }

  destroy() {
    this.stop();
    for (const url of [...this.pool.keys()]) this.drop(url);
  }
}

export type GrabbedMedia = {
  frames: string[]; // base64 JPEG data URLs (max 512px) for AI vision API
  thumb: string | null; // base64 JPEG data URL (max 300px)
  dur: number;
};

function captureDataUrl(
  src: CanvasImageSource,
  w0: number,
  h0: number,
  maxDim: number
): string | null {
  try {
    if (!w0 || !h0) return null;
    const cv = document.createElement("canvas");
    const sc = Math.min(1, maxDim / Math.max(w0, h0));
    cv.width = Math.max(1, Math.round(w0 * sc));
    cv.height = Math.max(1, Math.round(h0 * sc));
    const ctx = cv.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(src, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  }
}

/**
 * Extracts frames (15%, 50%, 85% for videos) + thumbnail + duration in the browser.
 * Raw files stay local in the browser; only compressed frames are sent for AI summarization.
 */
export function grabMedia(file: File): Promise<GrabbedMedia> {
  return new Promise((resolve) => {
    const out: GrabbedMedia = { frames: [], thumb: null, dur: 0 };
    let done = false;
    const url = URL.createObjectURL(file);

    const finish = () => {
      if (!done) {
        done = true;
        URL.revokeObjectURL(url);
        resolve(out);
      }
    };

    const timer = window.setTimeout(finish, 8000);
    const fin = () => {
      window.clearTimeout(timer);
      finish();
    };

    if (file.type.startsWith("image/")) {
      const im = new Image();
      im.onload = () => {
        const frame = captureDataUrl(im, im.naturalWidth, im.naturalHeight, 512);
        if (frame) out.frames.push(frame);
        out.thumb = captureDataUrl(im, im.naturalWidth, im.naturalHeight, 300);
        fin();
      };
      im.onerror = fin;
      im.src = url;
      return;
    }

    if (file.type.startsWith("video/")) {
      const vd = document.createElement("video");
      vd.muted = true;
      vd.playsInline = true;
      vd.preload = "auto";
      vd.src = url;
      vd.onerror = fin;
      vd.onloadeddata = async () => {
        try {
          out.dur = Number.isFinite(vd.duration) ? vd.duration : 0;
          const ts = out.dur ? [0.15, 0.5, 0.85].map((f) => f * out.dur) : [0];
          for (let i = 0; i < ts.length; i++) {
            const t = ts[i];
            await new Promise<void>((r) => {
              const onSeeked = () => {
                vd.removeEventListener("seeked", onSeeked);
                r();
              };
              vd.addEventListener("seeked", onSeeked);
              vd.currentTime = t;
              window.setTimeout(onSeeked, 1500);
            });
            const frame = captureDataUrl(vd, vd.videoWidth, vd.videoHeight, 512);
            if (frame) out.frames.push(frame);
            if (i === 1 || ts.length === 1) {
              out.thumb = captureDataUrl(vd, vd.videoWidth, vd.videoHeight, 300);
            }
          }
        } catch {
          // ignore frame extraction errors
        }
        fin();
      };
      return;
    }

    if (file.type.startsWith("audio/")) {
      const a = document.createElement("audio");
      a.preload = "metadata";
      a.src = url;
      a.onloadedmetadata = () => {
        out.dur = Number.isFinite(a.duration) ? a.duration : 0;
        fin();
      };
      a.onerror = fin;
      return;
    }

    fin();
  });
}

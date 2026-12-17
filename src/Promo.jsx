import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { loadFont } from "@remotion/google-fonts/Poppins";
import "./app.css";
import { mount, renderFrame, W, H } from "./engine.js";

// Poppins for headlines, callouts and captions
const { fontFamily } = loadFont("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin"],
});

// Put your finished voice-over file inside the "public" folder, then change
// null to its name, for example "voiceover.mp3"
const VOICEOVER_FILE = null;

export const Promo = () => {
  const frame = useCurrentFrame();
  const ref = useRef(null);
  const handle = useRef(null);
  const mounted = useRef(false);

  if (handle.current === null) {
    handle.current = delayRender("Loading app screens");
  }

  useLayoutEffect(() => {
    if (!mounted.current) {
      mount(ref.current, {
        fontFamily,
        assets: {
          "avatar.jpg": staticFile("avatar.jpg"),
          "app-icon.svg": staticFile("app-icon.svg"),
        },
      });
      mounted.current = true;
      // wait until every picture has loaded before the first frame is captured
      const imgs = Array.from(ref.current.querySelectorAll("img"));
      Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.onload = res;
                img.onerror = res;
              })
        )
      ).then(() => {
        renderFrame(frame);
        continueRender(handle.current);
      });
    }
    renderFrame(frame);
  }, [frame]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#03130a" }}>
      <div ref={ref} style={{ position: "absolute", left: 0, top: 0, width: W, height: H }} />
      {VOICEOVER_FILE ? <Audio src={staticFile(VOICEOVER_FILE)} /> : null}
    </AbsoluteFill>
  );
};

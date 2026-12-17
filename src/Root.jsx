import React from "react";
import { Composition } from "remotion";
import { Promo } from "./Promo";
import { DURATION, FPS, W, H } from "./engine.js";

export const RemotionRoot = () => {
  return (
    <Composition
      id="PesaTrackerPromo"
      component={Promo}
      durationInFrames={DURATION} // 60 seconds x 30 frames
      fps={FPS}
      width={W}
      height={H}
    />
  );
};

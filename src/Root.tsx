import React from "react";
import { Composition } from "remotion";
import { ChatVideo } from "./ChatVideo";
import scriptData from "./data/script.json";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TestComposition"
        component={ChatVideo}
        durationInFrames={Math.round(scriptData.duration * scriptData.fps)}
        fps={scriptData.fps}
        width={scriptData.width}
        height={scriptData.height}
      />
    </>
  );
};

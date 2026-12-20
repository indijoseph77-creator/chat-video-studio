import React from "react";
import { Composition } from "remotion";
import { ChatVideo } from "./ChatVideo";
import scriptData from "./data/script.json";

export const RemotionRoot: React.FC = () => {
  const fps = scriptData.fps;
  const fullFrames = Math.max(60, Math.round(scriptData.duration * fps));
  const previewFrames = Math.min(fullFrames, Math.round(25 * fps));

  return (
    <>
      <Composition
        id="PreviewComp"
        component={ChatVideo}
        durationInFrames={previewFrames}
        fps={fps}
        width={scriptData.width}
        height={scriptData.height}
      />
      <Composition
        id="FullVideo"
        component={ChatVideo}
        durationInFrames={fullFrames}
        fps={fps}
        width={scriptData.width}
        height={scriptData.height}
      />
    </>
  );
};

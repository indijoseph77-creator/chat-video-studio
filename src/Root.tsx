import { Composition } from "remotion";
import { ChatVideo } from "./ChatVideo";
import script from "./data/script.json";

export const App = () => (
  <>
    <Composition
      id="TestComposition"
      component={ChatVideo}
      durationInFrames={Math.round(script.duration * script.fps)}
      fps={script.fps}
      width={script.width}
      height={script.height}
    />
  </>
);

export default App;

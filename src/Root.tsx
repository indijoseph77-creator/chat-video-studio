import { Root, Composition } from "remotion";
import { ChatVideo } from "./ChatVideo";
import script from "./data/script.json";

export const App = () => (
  <Root>
    <Composition
      id="TestComposition"
      component={ChatVideo}
      durationInFrames={script.duration * script.fps}
      fps={script.fps}
      width={script.width}
      height={script.height}
    />
  </Root>
);

export default App;

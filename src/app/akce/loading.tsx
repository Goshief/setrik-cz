import { AkceLoadingState } from "./AkcePageStates";

/**
 * First streamed HTML if this route ever hits the Worker. Keep the smoke
 * heading here so a cold 1102 cannot replace the document before assets load.
 */
export default function AkceLoading() {
  return <AkceLoadingState />;
}

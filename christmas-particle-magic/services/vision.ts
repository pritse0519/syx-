import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";

let gestureRecognizer: GestureRecognizer | null = null;

export const initializeGestureRecognizer = async () => {
  if (gestureRecognizer) return gestureRecognizer;

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
  );

  gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
  });

  return gestureRecognizer;
};

export const detectGesture = (video: HTMLVideoElement) => {
  if (!gestureRecognizer) return null;
  const nowInMs = Date.now();
  const results = gestureRecognizer.recognizeForVideo(video, nowInMs);
  
  if (results.gestures.length > 0) {
    // Return the category name of the first hand
    // Common categories: "Closed_Fist", "Open_Palm", "Pointing_Up", "Thumb_Down", "Thumb_Up", "Victory", "ILoveYou"
    return results.gestures[0][0]; 
  }
  return null;
};

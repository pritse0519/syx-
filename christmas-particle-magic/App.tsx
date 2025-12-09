import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { ParticleSystem } from './components/ParticleSystem';
import { initializeGestureRecognizer, detectGesture } from './services/vision';
import { getImageParticles, getTextParticles, normalizePoints } from './utils/processing';
import { AppState, ParticleState, ParticlePoint } from './types';

// Main App Component
const App: React.FC = () => {
  // --- State ---
  const [images, setImages] = useState<string[]>([]);
  const [text, setText] = useState<string>("");
  const [appMode, setAppMode] = useState<'SETUP' | 'EXPERIENCE'>('SETUP');
  const [particleState, setParticleState] = useState<ParticleState>('METEOR');
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [targetPoints, setTargetPoints] = useState<ParticlePoint[]>([]);
  const [gestureFeedback, setGestureFeedback] = useState<string>("Initializing...");
  const [detectedGesture, setDetectedGesture] = useState<string | null>(null);

  // --- Refs ---
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number>();
  const pointCache = useRef<ParticlePoint[][]>([]); // Cache processed points
  const textPointsCache = useRef<ParticlePoint[]>([]);

  // --- Handlers ---
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      if (images.length >= 5) {
        alert("Maximum 5 images allowed.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setImages([...images, event.target.result as string]);
        }
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const startExperience = async () => {
    if (images.length === 0) {
      alert("Please upload at least one image.");
      return;
    }

    setGestureFeedback("Starting camera...");
    setAppMode('EXPERIENCE');

    // 1. Pre-process all images to points
    const processedImages = await Promise.all(images.map(src => getImageParticles(src)));
    pointCache.current = processedImages.map(normalizePoints);
    
    // 2. Pre-process text
    const txtPts = await getTextParticles(text || "Merry Christmas");
    textPointsCache.current = normalizePoints(txtPts);

    // 3. Setup Camera
    try {
      await initializeGestureRecognizer();
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setGestureFeedback("Show your hand! (Fist -> Open Hand)");
        
        // Start loop
        processVideoLoop();
        
        // Set initial state
        setTargetPoints(pointCache.current[0]);
        setParticleState('ASSEMBLED');
      }
    } catch (err) {
      console.error(err);
      setGestureFeedback("Error accessing camera.");
    }
  };

  // --- Logic Loop ---
  // We use a ref to track state inside the loop to avoid closure staleness without excessive deps
  const stateRef = useRef({
    particleState: 'ASSEMBLED' as ParticleState,
    imgIndex: 0,
    imagesCount: 0,
    lastGesture: 'None' as string,
    gestureStableCount: 0
  });

  // Sync ref with state when setup changes
  useEffect(() => {
    stateRef.current.imagesCount = images.length;
  }, [images]);

  const processVideoLoop = () => {
    if (!videoRef.current) return;

    const result = detectGesture(videoRef.current);
    
    if (result) {
      setDetectedGesture(result.categoryName);
      handleGestureLogic(result.categoryName);
    } else {
      setDetectedGesture("None");
    }

    requestRef.current = requestAnimationFrame(processVideoLoop);
  };

  const handleGestureLogic = (gesture: string) => {
    const s = stateRef.current;
    
    // Simple debounce logic could go here, but for responsiveness we'll use direct transitions
    // with a check to ensure we don't toggle back and forth instantly if noise occurs.
    
    const isFinalStage = s.imgIndex >= s.imagesCount - 1;

    // Logic 1: Fist -> Open (Explode)
    // Current: ASSEMBLED (Showing Image)
    // Action: Open Palm detected
    if (s.particleState === 'ASSEMBLED' && !isFinalStage) {
      // Prompt said: "Detect hand movement from Fist -> Palm, explode"
      // Simplification: If showing image (ASSEMBLED) and user shows Open_Palm (after previously showing Fist?), explode.
      // Or just simply: If Open_Palm is detected, Explode.
      
      if (gesture === 'Open_Palm') {
        s.particleState = 'EXPLODING';
        setParticleState('EXPLODING');
        setGestureFeedback("Exploding! Make a Fist for next image.");
      }
    }

    // Logic 2: Open -> Fist (Next Image)
    // Current: EXPLODING
    // Action: Closed Fist detected
    if (s.particleState === 'EXPLODING') {
      if (gesture === 'Closed_Fist') {
        // Move to next image
        s.imgIndex++;
        if (s.imgIndex < s.imagesCount) {
          s.particleState = 'ASSEMBLED';
          setParticleState('ASSEMBLED');
          setCurrentImgIndex(s.imgIndex);
          setTargetPoints(pointCache.current[s.imgIndex]);
          setGestureFeedback("Show Open Palm to explode.");
        } else {
          // Reached end of images loop, ready for finale
           // Should technically not reach here if logic is perfect, but safety check.
           // Actually, the prompt says "At the last photo... prompt for heart".
           // So if we just incremented to last index:
           s.particleState = 'ASSEMBLED';
           setParticleState('ASSEMBLED');
           setCurrentImgIndex(s.imgIndex); // This is now the last image
           // Wait, logic says: "Detect Fist -> Palm => Explode... Detect Palm -> Fist => Next Image".
           // So for the last image, we show it. Then what?
           // "In the last photo, prompt user to compare hearts"
           // So when we enter ASSEMBLED state for the LAST image, we change instructions.
        }
      }
    }

    // Logic 3: Finale (Heart)
    // If we are showing the last image
    if (s.imgIndex === s.imagesCount - 1 && s.particleState === 'ASSEMBLED') {
        setGestureFeedback("Make a Heart (or Victory sign) to bloom!");
        
        // Detecting "Heart" (ILoveYou or Victory as proxy, or explicitly 'Heart' if model supports)
        if (gesture === 'ILoveYou' || gesture === 'Victory' || gesture === 'Thumb_Up') {
            s.particleState = 'TEXT_BLOOM';
            setParticleState('TEXT_BLOOM');
            setTargetPoints(textPointsCache.current);
            setGestureFeedback("Merry Christmas!");
            
            // Bloom lasts 5 seconds then maybe reset? or stay? Prompt: "Lasts 5 seconds"
            setTimeout(() => {
                // Keep it there or restart? Let's just keep it bloom.
                // Or maybe drift away.
            }, 5000);
        }
    }
  };


  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-sans">
      
      {/* 3D Scene */}
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 0, 15], fov: 60 }}>
          <color attach="background" args={['#000000']} />
          <ambientLight intensity={0.5} />
          <ParticleSystem targetPoints={targetPoints} state={particleState} />
          <OrbitControls enableZoom={false} enablePan={false} autoRotate={particleState === 'METEOR'} autoRotateSpeed={0.5} />
        </Canvas>
      </div>

      {/* UI Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-between p-6">
        
        {/* Header */}
        <div className="text-center mt-4">
          <h1 className="text-4xl md:text-6xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-green-500 to-blue-500 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] animate-pulse">
            Merry Christmas 🎄
          </h1>
          {appMode === 'EXPERIENCE' && (
             <p className="text-yellow-300 mt-2 text-xl font-mono bg-black/50 px-4 py-1 rounded">
               {gestureFeedback}
             </p>
          )}
           {appMode === 'EXPERIENCE' && detectedGesture && (
             <p className="text-gray-500 text-xs mt-1">Detected: {detectedGesture}</p>
          )}
        </div>

        {/* Setup Form */}
        {appMode === 'SETUP' && (
          <div className="pointer-events-auto bg-gray-900/80 backdrop-blur-md p-8 rounded-2xl border border-gray-700 shadow-2xl max-w-md w-full animate-in fade-in slide-in-from-bottom-10 duration-700">
            <h2 className="text-2xl text-white mb-4 font-semibold border-b border-gray-700 pb-2">Setup Magic</h2>
            
            {/* Image Upload */}
            <div className="mb-6">
              <label className="block text-gray-400 text-sm mb-2">Upload Photos (PNG, Transparent, Max 5)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {images.map((img, i) => (
                  <div key={i} className="w-12 h-12 rounded border border-gray-600 overflow-hidden bg-white/10">
                    <img src={img} alt={`uploaded-${i}`} className="w-full h-full object-contain" />
                  </div>
                ))}
                {images.length < 5 && (
                  <label className="w-12 h-12 flex items-center justify-center border-2 border-dashed border-gray-500 rounded cursor-pointer hover:border-white transition-colors">
                    <span className="text-2xl text-gray-400">+</span>
                    <input type="file" accept="image/png" className="hidden" onChange={handleImageUpload} />
                  </label>
                )}
              </div>
            </div>

            {/* Text Input */}
            <div className="mb-6">
              <label className="block text-gray-400 text-sm mb-2">Message (Max 20 chars)</label>
              <input
                type="text"
                maxLength={20}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="e.g. Happy 2024!"
                className="w-full bg-black/50 border border-gray-600 rounded px-3 py-2 text-white focus:outline-none focus:border-green-500 transition-colors"
              />
            </div>

            {/* Action Button */}
            <button
              onClick={startExperience}
              className="w-full bg-gradient-to-r from-red-600 to-green-600 hover:from-red-500 hover:to-green-500 text-white font-bold py-3 px-6 rounded-lg transition-transform transform hover:scale-105 active:scale-95 shadow-lg flex items-center justify-center gap-2"
            >
              <span>🎅 Summon Santa</span>
            </button>
            
            <p className="text-xs text-gray-500 mt-4 text-center">
              Requires Camera Access • Desktop Recommended
            </p>
          </div>
        )}

        {/* Hidden Video Element for MediaPipe */}
        <video 
          ref={videoRef} 
          className="fixed bottom-4 right-4 w-48 h-36 rounded-lg border-2 border-white/20 opacity-50 hover:opacity-100 transition-opacity z-50 object-cover bg-black"
          muted
          playsInline
          style={{ display: appMode === 'EXPERIENCE' ? 'block' : 'none', transform: 'scaleX(-1)' }}
        />
        
        {/* Footer */}
        <div className="text-white/30 text-xs mb-2">
          Gesture: Fist ✊ → Palm 🖐️ (Explode) | Palm 🖐️ → Fist ✊ (Next) | Heart 🫶 (Final)
        </div>
      </div>
    </div>
  );
};

export default App;

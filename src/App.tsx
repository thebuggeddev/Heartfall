import { useEffect, useRef, useState } from 'react';
import { initScene } from './scene';
import { initHeartPreview } from './heartPreview';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const heartPreviewRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<any>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(5);
  const [gameState, setGameState] = useState<'start' | 'playing' | 'paused' | 'gameover'>('start');
  const [missEffect, setMissEffect] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const { cleanup, setGameState: setSceneState, reset } = initScene(
      containerRef.current, 
      () => setScore(s => s + 1),
      () => {
        setMissEffect(true);
        setTimeout(() => setMissEffect(false), 150);
        setLives(l => {
          const newLives = l - 1;
          if (newLives <= 0) {
            setGameState('gameover');
          }
          return newLives;
        });
      }
    );
    sceneRef.current = { setSceneState, reset };
    
    return () => {
      cleanup();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setSceneState(gameState);
    }
  }, [gameState]);

  useEffect(() => {
    if (gameState === 'gameover' && heartPreviewRef.current) {
      const { cleanup } = initHeartPreview(heartPreviewRef.current);
      return cleanup;
    }
  }, [gameState]);

  const startGame = () => {
    setScore(0);
    setLives(5);
    sceneRef.current?.reset();
    setGameState('playing');
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#a4d3e5] font-pixel select-none">
      {/* Miss Effect Overlay */}
      <div className={`absolute inset-0 z-20 pointer-events-none transition-colors duration-150 ${missEffect ? 'bg-red-500/40' : 'bg-transparent'}`} />

      {/* 3D Canvas Container */}
      <div ref={containerRef} className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing" />
      
      {/* Start Screen Overlay */}
      {gameState === 'start' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/20 backdrop-blur-sm">
          <h1 className="text-4xl sm:text-5xl md:text-7xl text-white drop-shadow-[4px_4px_0px_#FF3B3B] mb-8 sm:mb-12 text-center leading-tight">
            VOXEL<br/>HEARTS
          </h1>
          <button
            onClick={startGame}
            className="bg-[#FF3B3B] text-white px-6 py-3 sm:px-8 sm:py-4 text-lg sm:text-xl border-4 border-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all active:scale-95"
          >
            START GAME
          </button>
        </div>
      )}

      {/* Paused Overlay */}
      {gameState === 'paused' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm pointer-events-none">
          <h2 className="text-4xl sm:text-5xl text-white drop-shadow-[3px_3px_0px_black] tracking-widest">PAUSED</h2>
        </div>
      )}

      {/* Game Over Overlay */}
      {gameState === 'gameover' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md">
          <div className="bg-black border-4 border-white p-6 flex flex-col items-center shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] max-w-[90%] sm:max-w-md w-full mx-4">
            <h2 className="text-3xl sm:text-4xl text-[#FF3B3B] drop-shadow-[3px_3px_0px_white] mb-2 text-center">GAME OVER</h2>
            <p className="text-white text-xs sm:text-sm text-center leading-normal mt-5">
              YOU'VE WON <br/>
              <span className="text-2xl sm:text-3xl text-[#5b9d7a] drop-shadow-[2px_2px_0px_white] my-1 inline-block">{score}</span> <br/>
              HEARTS!
            </p>
            
            {/* 3D Heart Preview Container */}
            <div 
              ref={heartPreviewRef} 
              className="w-40 h-40 sm:w-48 sm:h-48 my-2 cursor-grab active:cursor-grabbing"
            />

            <button
              onClick={startGame}
              className="bg-[#5b9d7a] text-black px-8 py-3 text-sm border-4 border-white shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:translate-y-1 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all active:scale-95 w-full"
            >
              PLAY AGAIN
            </button>
          </div>
        </div>
      )}

      {/* Play/Pause Button */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <div className="absolute top-4 left-4 sm:top-8 sm:left-8 z-40 pointer-events-auto">
          <button
            onClick={() => setGameState(gameState === 'playing' ? 'paused' : 'playing')}
            className="bg-black text-white px-3 py-2 sm:px-4 sm:py-3 border-4 border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] active:scale-95 transition-transform text-[10px] sm:text-xs"
          >
            {gameState === 'playing' ? 'PAUSE' : 'PLAY'}
          </button>
        </div>
      )}

      {/* Top Right UI (Score & Lives) */}
      <div className="absolute top-4 right-4 sm:top-8 sm:right-8 z-20 pointer-events-none flex gap-2 sm:gap-4">
        <div className="bg-black px-2 py-2 sm:px-4 sm:py-3 border-4 border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] sm:shadow-[6px_6px_0px_0px_rgba(0,0,0,0.5)] flex flex-col items-center">
          <span className="text-white text-[6px] sm:text-[8px] uppercase mb-1 sm:mb-2">LIVES</span>
          <div className="flex gap-0.5 sm:gap-1">
            {[...Array(5)].map((_, i) => (
              <span key={i} className={`text-sm sm:text-xl ${i < lives ? 'text-[#FF3B3B]' : 'text-gray-700'}`}>
                ♥
              </span>
            ))}
          </div>
        </div>
        <div className="bg-black px-3 py-2 sm:px-6 py-3 border-4 border-white shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] sm:shadow-[6px_6px_0px_0px_rgba(0,0,0,0.5)] flex flex-col items-center min-w-[70px] sm:min-w-[100px]">
          <span className="text-white text-[6px] sm:text-[8px] uppercase mb-1 sm:mb-2">SCORE</span>
          <span className="text-lg sm:text-2xl text-[#FF3B3B] drop-shadow-[2px_2px_0px_white] leading-none">{score}</span>
        </div>
      </div>

      {/* Instructions UI */}
      <div className="absolute bottom-4 sm:bottom-8 left-0 w-full flex flex-col items-center z-20 pointer-events-none">
        <p className="text-white text-[8px] sm:text-[10px] uppercase mb-4 sm:mb-6 drop-shadow-[2px_2px_0px_black] text-center leading-loose">
          CLICK TO CATCH <br className="sm:hidden" />
          <span className="hidden sm:inline"> &bull; </span>
          DRAG TO ROTATE
        </p>
      </div>
    </div>
  );
}

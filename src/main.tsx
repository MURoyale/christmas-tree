import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { startScene } from './renderer';
import './style.css';

function ChristmasTree() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    try {
      return startScene(canvas.current!, setError);
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)));
    }
  }, []);

  return (
    <main>
      <canvas ref={canvas} role="img" aria-label="A rotating Christmas tree made of tiny characters, with golden lights, wrapped presents, and falling snow." />
      {error && <p role="status">{error.message}</p>}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<ChristmasTree />);

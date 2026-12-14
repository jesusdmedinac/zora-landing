import { useEffect, useImperativeHandle, useRef, type KeyboardEvent, type Ref } from 'react';
import type { ZoraCharacterState, ZoraReaction } from '../../lib/types';
import { ZoraCharacterEngine } from '../../lib/zora-character';

export interface ZoraStageHandle {
  setState: (state: ZoraCharacterState) => void;
  triggerReaction: (reaction: ZoraReaction) => void;
  triggerTap: () => void;
}

interface ZoraStageProps {
  ref?: Ref<ZoraStageHandle>;
  soundEnabled: boolean;
  compact?: boolean;
  onStateChange?: (state: ZoraCharacterState) => void;
}

export function ZoraStage({ ref, soundEnabled, compact = false, onStateChange }: ZoraStageProps) {
  const leftPathRef = useRef<SVGPathElement | null>(null);
  const rightPathRef = useRef<SVGPathElement | null>(null);
  const engineRef = useRef<ZoraCharacterEngine | null>(null);
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;

  useEffect(() => {
    const left = leftPathRef.current;
    const right = rightPathRef.current;
    if (!left || !right) return;

    const engine = new ZoraCharacterEngine(left, right, (nextState) => {
      onStateChangeRef.current?.(nextState);
    });
    engine.setSoundEnabled(soundEnabled);
    engine.start();
    engineRef.current = engine;

    if (compact) {
    return (
      <div
        className="zora-stage-compact"
        role="button"
        tabIndex={0}
        aria-label="Zora · Toca para saludar"
        onClick={() => engineRef.current?.triggerTap()}
        onKeyDown={handleKeyDown}
      >
        <svg
          className="mini-chat-eyes"
          viewBox="0 0 260 116"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            ref={leftPathRef}
            stroke="#4FE3F2"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
          <path
            ref={rightPathRef}
            stroke="#4FE3F2"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useImperativeHandle(
    ref,
    () => ({
      setState: (state) => engineRef.current?.setState(state),
      triggerReaction: (reaction) => engineRef.current?.triggerReaction(reaction),
      triggerTap: () => engineRef.current?.triggerTap(),
    }),
    [],
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      engineRef.current?.triggerTap();
    }
  };

  if (compact) {
    return (
      <div
        className="zora-stage-compact"
        role="button"
        tabIndex={0}
        aria-label="Zora · Toca para saludar"
        onClick={() => engineRef.current?.triggerTap()}
        onKeyDown={handleKeyDown}
      >
        <svg
          className="mini-chat-eyes"
          viewBox="0 0 260 116"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            ref={leftPathRef}
            stroke="#4FE3F2"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
          <path
            ref={rightPathRef}
            stroke="#4FE3F2"
            strokeWidth="12"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  return (
    <section className="stage-wrapper" aria-label="Zora">
      <div
        className="zora-stage"
        id="zora-stage"
        role="button"
        tabIndex={0}
        aria-label="Zora · Toca para saludar"
        onClick={() => engineRef.current?.triggerTap()}
        onKeyDown={handleKeyDown}
      >
        <svg
          className="zora-character-svg"
          viewBox="0 0 260 116"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            ref={leftPathRef}
            id="zora-eye-left"
            stroke="#4FE3F2"
            strokeWidth="9.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            ref={rightPathRef}
            id="zora-eye-right"
            stroke="#4FE3F2"
            strokeWidth="9.8"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
    </section>
  );
}

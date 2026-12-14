import { useEffect, useRef } from 'react';
import type { ChatTurn } from '../../lib/types';

interface StarterItem {
  label: string;
  kind: 'text' | 'photo';
  prompt?: string;
  accent?: boolean;
}

const STARTERS: StarterItem[] = [
  {
    label: 'El volante vibra al frenar',
    kind: 'text',
    prompt: 'El volante vibra cuando freno en carretera. ¿Qué debería revisar primero?',
  },
  {
    label: 'Ruido de tic-tic en ralentí',
    kind: 'text',
    prompt: 'Mi motor hace un tic-tic ligero en ralentí. ¿Qué causas comunes tiene?',
  },
  {
    label: 'Analizar foto de testigo o pieza',
    kind: 'photo',
    accent: true,
  },
  {
    label: 'Registrar servicio en mi garaje',
    kind: 'text',
    prompt: 'Hoy le hice cambio de aceite sintético y filtro a mi Civic 2018. Guárdalo en mi garaje.',
  },
];

interface ChatStreamProps {
  history: ChatTurn[];
  onSelectPrompt: (prompt: string) => void;
  onSelectPhoto: () => void;
}

export function ChatStream({ history, onSelectPrompt, onSelectPhoto }: ChatStreamProps) {
  const streamRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = streamRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [history]);

  return (
    <section className="chat-stream" id="chat-stream" aria-live="polite" ref={streamRef}>
      <div className="empty-intro" id="empty-intro" hidden={history.length > 0}>
        <p className="greeting-text">
          Hola. Soy Zora — tu copiloto automotriz. ¿Qué necesitas revisar hoy en tu auto?
        </p>
        <p className="greeting-sub">
          Sin cajas negras ni alarmas innecesarias. Tu historial vive local en tu navegador.
        </p>

        <div className="starter-grid">
          {STARTERS.map((item) => (
            <button
              key={item.label}
              type="button"
              className={item.accent ? 'starter-chip accent' : 'starter-chip'}
              onClick={() => {
                if (item.kind === 'photo') {
                  onSelectPhoto();
                } else if (item.prompt) {
                  onSelectPrompt(item.prompt);
                }
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <a href="/manifesto" className="intro-manifesto-link">
          Lee el manifiesto de Zora →
        </a>
      </div>

      <div id="messages-list">
        {history.map((turn) => (
          <div key={turn.id} className={`msg-row ${turn.role}`}>
            <div className="msg-bubble">{turn.text}</div>
            {turn.memorySaved && (
              <div className="memory-toast">Guardado en Garaje Vault: {turn.memorySaved}</div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

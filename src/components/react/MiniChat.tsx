import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ZoraApiReply, ZoraCharacterState } from '../../lib/types';
import { STATE_LABELS } from '../../lib/zora-character';
import '../../styles/mini-chat.css';
import { ZoraStage, type ZoraStageHandle } from './ZoraStage';

interface MiniTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface QuickChip {
  labelEs: string;
  labelEn: string;
  promptEs: string;
  promptEn: string;
}

const STATE_LABELS_EN: Record<ZoraCharacterState, string> = {
  idle: 'Idle',
  thinking: 'Thinking',
  happy: 'Happy',
  curious: 'Curious',
  attention: 'Attention',
  voice: 'Voice Mode',
  sleeping: 'Sleeping',
};

const QUICK_CHIPS: QuickChip[] = [
  {
    labelEs: 'Intervalo de aceite 0W-20',
    labelEn: '0W-20 oil change interval',
    promptEs: '¿Cada cuántos kilómetros debo cambiar el aceite sintético 0W-20?',
    promptEn: 'How often should I change 0W-20 synthetic motor oil?',
  },
  {
    labelEs: 'Testigo de presión de llantas',
    labelEn: 'Tire pressure light on',
    promptEs: 'Se encendió el testigo de presión de llantas. ¿Qué reviso primero?',
    promptEn: 'My tire pressure warning light came on. What should I check first?',
  },
  {
    labelEs: 'Refacción nueva vs. usada',
    labelEn: 'New vs. salvage part',
    promptEs: '¿Cuándo conviene una refacción usada de yonke vs una nueva?',
    promptEn: 'When is a used salvage part worth it versus buying a new OEM part?',
  },
];

export function MiniChat() {
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [turns, setTurns] = useState<MiniTurn[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [characterState, setCharacterState] = useState<ZoraCharacterState>('idle');

  const stageRef = useRef<ZoraStageHandle | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const busyRef = useRef(false);
  const idleResetTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const readLang = (): 'es' | 'en' =>
      document.body.getAttribute('data-lang') === 'en' ? 'en' : 'es';

    setLang(readLang());

    const observer = new MutationObserver(() => {
      setLang(readLang());
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-lang'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (idleResetTimerRef.current !== undefined) {
        window.clearTimeout(idleResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = messagesRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns]);

  const sendMini = async (raw: string) => {
    const text = raw.trim();
    if (!text || busyRef.current) return;

    busyRef.current = true;
    setBusy(true);
    setInputValue('');
    if (idleResetTimerRef.current !== undefined) {
      window.clearTimeout(idleResetTimerRef.current);
      idleResetTimerRef.current = undefined;
    }

    const userTurn: MiniTurn = { id: `u_${Date.now()}`, role: 'user', text };
    const nextHistory = turns.slice(-5).map((t) => ({ role: t.role, text: t.text }));
    setTurns((prev) => [...prev, userTurn]);
    stageRef.current?.setState('thinking');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextHistory,
          memories: [],
          vehicleName: lang === 'en' ? 'Your vehicle' : 'Tu vehículo',
        }),
      });
      const data = (await res.json()) as ZoraApiReply & { error?: string };
      const fallback =
        lang === 'en'
          ? 'Could not connect right now. You can also try the full app.'
          : 'No pude conectarme en este momento. Puedes probar también en la app completa.';
      const reply = res.ok && data.reply ? data.reply : fallback;
      setTurns((prev) => [...prev, { id: `a_${Date.now()}`, role: 'assistant', text: reply }]);

      const nextState = res.ok && data.state ? data.state : 'idle';
      stageRef.current?.setState(nextState);
      if (res.ok && data.reaction && data.reaction !== 'none') {
        stageRef.current?.triggerReaction(data.reaction);
      }
      if (nextState !== 'idle') {
        idleResetTimerRef.current = window.setTimeout(() => {
          idleResetTimerRef.current = undefined;
          if (!busyRef.current) {
            stageRef.current?.setState('idle');
          }
        }, 4500);
      }
    } catch {
      const fallback =
        lang === 'en'
          ? 'Could not connect right now. Please try again in a few seconds.'
          : 'No pude conectarme en este momento. Intenta de nuevo en unos segundos.';
      setTurns((prev) => [...prev, { id: `a_${Date.now()}`, role: 'assistant', text: fallback }]);
      stageRef.current?.setState('idle');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMini(inputValue);
  };

  const statusLabel =
    lang === 'en' ? STATE_LABELS_EN[characterState] : STATE_LABELS[characterState];

  return (
    <div className="mini-chat-card">
      <div className="mini-chat-header">
        <div className="mini-chat-identity">
          <ZoraStage
            ref={stageRef}
            compact
            soundEnabled={false}
            onStateChange={setCharacterState}
          />
          <div>
            <div className="mini-chat-title">Zora Copilot</div>
            <div
              id="mini-status"
              className="mini-chat-status"
              data-state={characterState}
            >
              {statusLabel} · Gemma 4
            </div>
          </div>
        </div>
        <a href="/" className="mini-chat-open-link">
          {lang === 'en' ? 'Open full app →' : 'Abrir app completa →'}
        </a>
      </div>

      <div id="mini-messages" className="mini-chat-messages" aria-live="polite" ref={messagesRef}>
        <div className="mini-msg assistant">
          {lang === 'en'
            ? 'Hi. Tell me what symptom or maintenance question you have and I will give you clear next steps without unnecessary jargon.'
            : 'Hola. Cuéntame qué síntoma o duda tienes con tu auto y te doy pasos claros sin tecnicismos innecesarios.'}
        </div>
        {turns.map((turn) => (
          <div key={turn.id} className={`mini-msg ${turn.role}`}>
            {turn.text}
          </div>
        ))}
      </div>

      <div className="mini-chips">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip.labelEn}
            type="button"
            className="mini-chip"
            disabled={busy}
            onClick={() => void sendMini(lang === 'en' ? chip.promptEn : chip.promptEs)}
          >
            {lang === 'en' ? chip.labelEn : chip.labelEs}
          </button>
        ))}
      </div>

      <form id="mini-chat-form" className="mini-form" onSubmit={handleSubmit}>
        <input
          id="mini-chat-input"
          className="mini-input"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={lang === 'en' ? 'Ask about your car...' : 'Pregunta sobre tu auto...'}
          autoComplete="off"
        />
        <button id="mini-chat-send" className="mini-send" type="submit" disabled={busy}>
          {lang === 'en' ? 'Send' : 'Enviar'}
        </button>
      </form>
    </div>
  );
}

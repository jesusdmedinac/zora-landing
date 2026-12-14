import { useEffect, useRef, useState, type FormEvent } from 'react';
import '../../styles/mini-chat.css';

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
  const messagesRef = useRef<HTMLDivElement | null>(null);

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
    const el = messagesRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns]);

  const sendMini = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;

    setBusy(true);
    setInputValue('');

    const userTurn: MiniTurn = { id: `u_${Date.now()}`, role: 'user', text };
    const nextHistory = turns.slice(-5).map((t) => ({ role: t.role, text: t.text }));
    setTurns((prev) => [...prev, userTurn]);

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
      const data = (await res.json()) as { reply?: string };
      const fallback =
        lang === 'en'
          ? 'Could not connect right now. You can also try the full app.'
          : 'No pude conectarme en este momento. Puedes probar también en la app completa.';
      const reply = res.ok && data.reply ? data.reply : fallback;
      setTurns((prev) => [...prev, { id: `a_${Date.now()}`, role: 'assistant', text: reply }]);
    } catch {
      const fallback =
        lang === 'en'
          ? 'Could not connect right now. Please try again in a few seconds.'
          : 'No pude conectarme en este momento. Intenta de nuevo en unos segundos.';
      setTurns((prev) => [...prev, { id: `a_${Date.now()}`, role: 'assistant', text: fallback }]);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendMini(inputValue);
  };

  const eyeStroke = busy ? '#8A4DFF' : '#4FE3F2';
  const statusText =
    lang === 'en'
      ? busy
        ? 'Thinking · Gemma 4'
        : 'Idle · Gemma 4'
      : busy
        ? 'Pensando · Gemma 4'
        : 'En reposo · Gemma 4';

  return (
    <div className="mini-chat-card">
      <div className="mini-chat-header">
        <div className="mini-chat-identity">
          <svg className="mini-chat-eyes" viewBox="0 0 120 60" fill="none" aria-hidden="true">
            <path
              id="mini-eye-l"
              d="M22 44 A16 16 0 1 1 45 44"
              stroke={eyeStroke}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              id="mini-eye-r"
              d="M75 44 A16 16 0 1 1 98 44"
              stroke={eyeStroke}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </svg>
          <div>
            <div className="mini-chat-title">Zora Copilot</div>
            <div
              id="mini-status"
              className="mini-chat-status"
              data-state={busy ? 'thinking' : 'idle'}
            >
              {statusText}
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

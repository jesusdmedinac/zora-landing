import { useCallback, useEffect, useRef, useState } from 'react';
import { useGarageVault } from '../../hooks/useGarageVault';
import type { CompressedImage } from '../../lib/image-compress';
import type { ChatTurn, ZoraApiReply, ZoraCharacterState } from '../../lib/types';
import { STATE_LABELS } from '../../lib/zora-character';
import { ChatComposer, type ChatComposerHandle } from './ChatComposer';
import { ChatStream } from './ChatStream';
import { GarageVaultDrawer } from './GarageVaultDrawer';
import { ZoraStage, type ZoraStageHandle } from './ZoraStage';

export function ZoraApp() {
  const vault = useGarageVault();
  const [characterState, setCharacterState] = useState<ZoraCharacterState>('idle');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [vaultOpen, setVaultOpen] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  const stageRef = useRef<ZoraStageHandle | null>(null);
  const composerRef = useRef<ChatComposerHandle | null>(null);
  const vaultBtnRef = useRef<HTMLButtonElement | null>(null);
  const idleResetTimerRef = useRef<number | undefined>(undefined);
  const busyRef = useRef(false);
  const initialQueryHandledRef = useRef(false);

  // Sync persisted sound preference on client mount
  useEffect(() => {
    const saved = window.localStorage.getItem('zora_sound');
    if (saved === 'off') {
      setSoundEnabled(false);
    }
  }, []);

  // Clear pending idle timer on unmount
  useEffect(() => {
    return () => {
      if (idleResetTimerRef.current !== undefined) {
        window.clearTimeout(idleResetTimerRef.current);
      }
    };
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      window.localStorage.setItem('zora_sound', next ? 'on' : 'off');
      return next;
    });
  };

  const closeVault = useCallback(() => {
    setVaultOpen(false);
    vaultBtnRef.current?.focus();
  }, []);

  const sendPrompt = useCallback(
    async (rawText: string, image: CompressedImage | null = null) => {
      const text = rawText.trim();
      if (busyRef.current || (!text && !image)) return;

      busyRef.current = true;
      setBusy(true);
      if (idleResetTimerRef.current !== undefined) {
        window.clearTimeout(idleResetTimerRef.current);
        idleResetTimerRef.current = undefined;
      }

      const displayText = text || 'Analiza esta foto de mi auto.';
      const userTurn: ChatTurn = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: displayText,
        hasImage: Boolean(image),
        createdAt: Date.now(),
      };
      vault.appendTurn(userTurn, true);

      const recentHistory = vault.history.slice(-7).map((t) => ({ role: t.role, text: t.text }));
      stageRef.current?.setState('thinking');

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: displayText,
            history: recentHistory,
            memories: vault.memories,
            vehicleName: vault.activeVehicle,
            image: image ? { mimeType: image.mimeType, base64: image.base64 } : null,
          }),
        });

        const data = (await res.json()) as ZoraApiReply & { error?: string };
        if (!res.ok || !data.reply) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }

        let savedMemoryText: string | undefined;
        if (data.memoryProposal?.content) {
          await vault.remember(data.memoryProposal.category, data.memoryProposal.content);
          savedMemoryText = data.memoryProposal.content;
        }

        const assistantTurn: ChatTurn = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          state: data.state,
          memorySaved: savedMemoryText,
          createdAt: Date.now(),
        };
        vault.appendTurn(assistantTurn, true);

        const nextState = data.state || 'idle';
        stageRef.current?.setState(nextState);
        if (data.reaction && data.reaction !== 'none') {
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
        const fallbackTurn: ChatTurn = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: 'No pude conectarme en este momento. Inténtalo de nuevo en unos segundos.',
          createdAt: Date.now(),
        };
        vault.appendTurn(fallbackTurn, false);
        stageRef.current?.setState('idle');
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [vault],
  );

  // Support launching a live query directly from /acerca-de or /en/ via /?q=...
  useEffect(() => {
    if (!vault.hydrated || initialQueryHandledRef.current) return;
    initialQueryHandledRef.current = true;
    const initialQuery = new URLSearchParams(window.location.search).get('q')?.trim();
    if (initialQuery) {
      window.history.replaceState({}, '', '/');
      void sendPrompt(initialQuery);
    }
  }, [vault.hydrated, sendPrompt]);

  const handleSaveVehicle = async (name: string) => {
    await vault.saveVehicle(name);
    stageRef.current?.triggerReaction('remember');
  };

  const handleExportJson = async () => {
    const json = await vault.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zora-garage-vault.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearVault = async () => {
    await vault.clearAll();
    stageRef.current?.setState('idle');
    closeVault();
  };

  return (
    <>
      <main className="app-shell" id="app-shell">
        <header className="top-bar">
          <div className="brand-group">
            <button
              type="button"
              className="sidebar-toggle-btn"
              data-open-sidebar
              aria-label="Abrir menú de navegación"
              aria-expanded="false"
              title="Menú"
              onClick={() => window.dispatchEvent(new CustomEvent('zora:open-sidebar'))}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
                <line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            </button>
            <img src="/brand/zora-mark.svg" alt="" className="brand-icon" width="22" height="22" />
            <span className="brand-name">Zora</span>
            <span className="state-pill" id="state-pill" data-state={characterState}>
              <span className="state-dot" aria-hidden="true" />
              <span id="state-name">{STATE_LABELS[characterState]}</span>
            </span>
          </div>

          <div className="top-actions">
            <button
              type="button"
              className="icon-btn"
              id="sound-btn"
              aria-pressed={soundEnabled}
              aria-label="Activar o silenciar sonidos de Zora"
              title="Sonido"
              style={{ opacity: soundEnabled ? 1 : 0.55 }}
              onClick={toggleSound}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            </button>

            <button
              ref={vaultBtnRef}
              type="button"
              className="icon-btn"
              id="vault-btn"
              aria-label="Abrir Garaje Vault local"
              onClick={() => setVaultOpen(true)}
            >
              <span>Vault</span>
              <span className="vault-badge" id="vault-badge">
                {vault.memories.length}
              </span>
            </button>
          </div>
        </header>

        <ZoraStage
          ref={stageRef}
          soundEnabled={soundEnabled}
          onStateChange={setCharacterState}
        />

        <ChatStream
          history={vault.history}
          onSelectPrompt={(prompt) => void sendPrompt(prompt)}
          onSelectPhoto={() => composerRef.current?.openPhotoPicker()}
        />

        <ChatComposer
          ref={composerRef}
          busy={busy}
          onSend={(text, image) => sendPrompt(text, image)}
        />
      </main>

      <GarageVaultDrawer
        open={vaultOpen}
        activeVehicle={vault.activeVehicle}
        memories={vault.memories}
        onClose={closeVault}
        onSaveVehicle={handleSaveVehicle}
        onDeleteMemory={vault.removeMemory}
        onExportJson={handleExportJson}
        onClearVault={handleClearVault}
      />
    </>
  );
}

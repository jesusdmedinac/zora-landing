import { compressImageFile, type CompressedImage } from '../lib/image-compress';
import type { ChatTurn, GarageMemory, ZoraApiReply } from '../lib/types';
import {
  addMemory,
  clearVault,
  deleteMemory,
  exportVaultJson,
  getActiveVehicle,
  listMemories,
  listMessages,
  saveMessage,
  setActiveVehicle,
} from '../lib/vault-db';
import { STATE_LABELS, ZoraCharacterEngine } from '../lib/zora-character';

export async function initZoraApp(): Promise<void> {
  const leftPath = document.getElementById('zora-eye-left') as SVGPathElement | null;
  const rightPath = document.getElementById('zora-eye-right') as SVGPathElement | null;
  const stageEl = document.getElementById('zora-stage');
  const statePill = document.getElementById('state-pill');
  const stateName = document.getElementById('state-name');
  const soundBtn = document.getElementById('sound-btn');
  const vaultBtn = document.getElementById('vault-btn');
  const vaultBadge = document.getElementById('vault-badge');
  const vaultDrawer = document.getElementById('vault-drawer');
  const vaultBackdrop = document.getElementById('vault-backdrop');
  const closeVaultBtn = document.getElementById('close-vault-btn');
  const vaultList = document.getElementById('vault-memories-list');
  const vaultVehicleInput = document.getElementById('vault-vehicle-input') as HTMLInputElement | null;
  const saveVehicleBtn = document.getElementById('save-vehicle-btn');
  const exportVaultBtn = document.getElementById('export-vault-btn');
  const clearVaultBtn = document.getElementById('clear-vault-btn');

  const emptyIntro = document.getElementById('empty-intro');
  const messagesList = document.getElementById('messages-list');
  const chatStream = document.getElementById('chat-stream');
  const composerInput = document.getElementById('composer-input') as HTMLTextAreaElement | null;
  const sendBtn = document.getElementById('send-btn') as HTMLButtonElement | null;
  const attachBtn = document.getElementById('attach-btn');
  const imageInput = document.getElementById('image-input') as HTMLInputElement | null;
  const imagePreviewBar = document.getElementById('image-preview-bar');
  const imagePreviewThumb = document.getElementById('image-preview-thumb') as HTMLImageElement | null;
  const removeImgBtn = document.getElementById('remove-img-btn');

  if (!leftPath || !rightPath || !messagesList || !composerInput || !sendBtn) return;

  const engine = new ZoraCharacterEngine(leftPath, rightPath, (nextState) => {
    if (statePill) statePill.setAttribute('data-state', nextState);
    if (stateName) stateName.textContent = STATE_LABELS[nextState];
  });
  engine.start();

  let soundEnabled = localStorage.getItem('zora_sound') !== 'off';
  engine.setSoundEnabled(soundEnabled);
  const syncSoundBtn = () => {
    if (!soundBtn) return;
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundBtn.style.opacity = soundEnabled ? '1' : '0.55';
  };
  syncSoundBtn();

  soundBtn?.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem('zora_sound', soundEnabled ? 'on' : 'off');
    engine.setSoundEnabled(soundEnabled);
    syncSoundBtn();
  });

  stageEl?.addEventListener('click', () => engine.triggerTap());
  stageEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      engine.triggerTap();
    }
  });

  let memories: GarageMemory[] = await listMemories();
  let history: ChatTurn[] = await listMessages();
  let activeVehicle = await getActiveVehicle();
  let pendingImage: CompressedImage | null = null;
  let busy = false;
  let idleResetTimer: number | undefined;

  if (vaultVehicleInput) vaultVehicleInput.value = activeVehicle;

  function renderVault(): void {
    if (vaultBadge) vaultBadge.textContent = String(memories.length);
    if (!vaultList) return;
    vaultList.innerHTML = '';
    if (memories.length === 0) {
      const p = document.createElement('p');
      p.className = 'sidebar-note';
      p.textContent =
        'Tu Garaje Vault está vacío. Cuando menciones tu auto, un cambio de aceite o un síntoma, Zora lo guardará aquí en tu navegador.';
      vaultList.appendChild(p);
      return;
    }
    for (const mem of memories) {
      const row = document.createElement('div');
      row.className = 'vault-mem-item';
      const info = document.createElement('div');
      const cat = document.createElement('div');
      cat.className = 'vault-mem-cat';
      cat.textContent = mem.category;
      const text = document.createElement('p');
      text.className = 'vault-mem-text';
      text.textContent = mem.content;
      info.append(cat, text);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'sidebar-icon-btn';
      del.setAttribute('aria-label', 'Eliminar memoria');
      del.textContent = '×';
      del.addEventListener('click', async () => {
        await deleteMemory(mem.id);
        memories = await listMemories();
        renderVault();
      });

      row.append(info, del);
      vaultList.appendChild(row);
    }
  }

  function appendMessageBubble(turn: ChatTurn): void {
    if (emptyIntro) emptyIntro.hidden = true;
    const row = document.createElement('div');
    row.className = `msg-row ${turn.role}`;
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.textContent = turn.text;
    row.appendChild(bubble);

    if (turn.memorySaved) {
      const toast = document.createElement('div');
      toast.className = 'memory-toast';
      toast.textContent = `Guardado en Garaje Vault: ${turn.memorySaved}`;
      row.appendChild(toast);
    }

    messagesList!.appendChild(row);
    if (chatStream) chatStream.scrollTop = chatStream.scrollHeight;
  }

  renderVault();
  for (const turn of history) {
    appendMessageBubble(turn);
  }

  function setVaultOpen(open: boolean): void {
    vaultDrawer?.classList.toggle('is-open', open);
    vaultBackdrop?.classList.toggle('is-open', open);
    vaultDrawer?.setAttribute('aria-hidden', String(!open));
  }

  vaultBtn?.addEventListener('click', () => setVaultOpen(true));
  closeVaultBtn?.addEventListener('click', () => {
    setVaultOpen(false);
    vaultBtn?.focus();
  });
  vaultBackdrop?.addEventListener('click', () => setVaultOpen(false));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && vaultDrawer?.classList.contains('is-open')) {
      setVaultOpen(false);
      vaultBtn?.focus();
    }
  });

  saveVehicleBtn?.addEventListener('click', async () => {
    if (!vaultVehicleInput) return;
    activeVehicle = vaultVehicleInput.value.trim() || 'Tu vehículo';
    await setActiveVehicle(activeVehicle);
    engine.triggerReaction('remember');
  });

  exportVaultBtn?.addEventListener('click', async () => {
    const json = await exportVaultJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zora-garage-vault.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  clearVaultBtn?.addEventListener('click', async () => {
    await clearVault();
    memories = [];
    history = [];
    activeVehicle = 'Tu vehículo';
    if (vaultVehicleInput) vaultVehicleInput.value = activeVehicle;
    messagesList.innerHTML = '';
    if (emptyIntro) emptyIntro.hidden = false;
    renderVault();
    engine.setState('idle');
    setVaultOpen(false);
  });

  function clearPendingImage(): void {
    pendingImage = null;
    imagePreviewBar?.classList.remove('has-image');
    if (imageInput) imageInput.value = '';
  }

  attachBtn?.addEventListener('click', () => imageInput?.click());
  removeImgBtn?.addEventListener('click', clearPendingImage);

  imageInput?.addEventListener('change', async () => {
    const file = imageInput.files?.[0];
    if (!file) return;
    try {
      pendingImage = await compressImageFile(file);
      if (imagePreviewThumb) imagePreviewThumb.src = pendingImage.previewUrl;
      imagePreviewBar?.classList.add('has-image');
    } catch {
      clearPendingImage();
    }
  });

  async function sendPrompt(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (busy || (!text && !pendingImage)) return;

    busy = true;
    if (idleResetTimer !== undefined) {
      window.clearTimeout(idleResetTimer);
      idleResetTimer = undefined;
    }
    sendBtn!.disabled = true;
    const imagePayload = pendingImage ? { mimeType: pendingImage.mimeType, base64: pendingImage.base64 } : null;
    const displayText = text || 'Analiza esta foto de mi auto.';
    clearPendingImage();
    composerInput!.value = '';
    composerInput!.style.height = 'auto';

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: displayText,
      hasImage: Boolean(imagePayload),
      createdAt: Date.now(),
    };
    history.push(userTurn);
    appendMessageBubble(userTurn);
    void saveMessage(userTurn);

    engine.setState('thinking');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: displayText,
          history: history.slice(-8, -1).map((t) => ({ role: t.role, text: t.text })),
          memories,
          vehicleName: activeVehicle,
          image: imagePayload,
        }),
      });

      const data = (await res.json()) as ZoraApiReply & { error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      let savedMemoryText: string | undefined;
      if (data.memoryProposal?.content) {
        await addMemory(data.memoryProposal.category, data.memoryProposal.content);
        memories = await listMemories();
        renderVault();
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
      history.push(assistantTurn);
      appendMessageBubble(assistantTurn);
      void saveMessage(assistantTurn);

      engine.setState(data.state || 'idle');
      if (data.reaction && data.reaction !== 'none') {
        engine.triggerReaction(data.reaction);
      }
      if (data.state && data.state !== 'idle') {
        idleResetTimer = window.setTimeout(() => {
          idleResetTimer = undefined;
          if (!busy) engine.setState('idle');
        }, 4500);
      }
    } catch {
      const fallbackTurn: ChatTurn = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: 'No pude conectarme en este momento. Inténtalo de nuevo en unos segundos.',
        createdAt: Date.now(),
      };
      history.push(fallbackTurn);
      appendMessageBubble(fallbackTurn);
      engine.setState('idle');
    } finally {
      busy = false;
      sendBtn!.disabled = false;
      composerInput!.focus();
    }
  }

  sendBtn.addEventListener('click', () => void sendPrompt(composerInput.value));
  composerInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(composerInput.value);
    }
  });
  composerInput.addEventListener('input', () => {
    composerInput.style.height = 'auto';
    composerInput.style.height = `${Math.min(composerInput.scrollHeight, 120)}px`;
  });

  document.querySelectorAll<HTMLButtonElement>('[data-starter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const kind = chip.dataset.starter;
      if (kind === 'photo') {
        imageInput?.click();
      } else if (chip.dataset.prompt) {
        void sendPrompt(chip.dataset.prompt);
      }
    });
  });

  // Support launching a live query directly from /acerca-de or /en/ via /?q=...
  const initialQuery = new URLSearchParams(window.location.search).get('q')?.trim();
  if (initialQuery) {
    window.history.replaceState({}, '', '/');
    void sendPrompt(initialQuery);
  }
}

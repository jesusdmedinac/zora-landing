import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { compressImageFile, type CompressedImage } from '../../lib/image-compress';

export interface ChatComposerHandle {
  openPhotoPicker: () => void;
  focusInput: () => void;
}

interface ChatComposerProps {
  ref?: Ref<ChatComposerHandle>;
  busy: boolean;
  onSend: (text: string, image: CompressedImage | null) => Promise<void>;
}

export function ChatComposer({ ref, busy, onSend }: ChatComposerProps) {
  const [text, setText] = useState('');
  const [pendingImage, setPendingImage] = useState<CompressedImage | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      openPhotoPicker: () => fileInputRef.current?.click(),
      focusInput: () => textareaRef.current?.focus(),
    }),
    [],
  );

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  const clearPendingImage = () => {
    setPendingImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPendingImage(compressed);
    } catch {
      clearPendingImage();
    }
  };

  const submit = async () => {
    const trimmed = text.trim();
    if (busy || (!trimmed && !pendingImage)) return;
    const imgToSend = pendingImage;
    setText('');
    clearPendingImage();
    await onSend(trimmed, imgToSend);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <footer className="composer-area">
      <div
        className={pendingImage ? 'image-preview-bar has-image' : 'image-preview-bar'}
        id="image-preview-bar"
      >
        {pendingImage && (
          <img
            id="image-preview-thumb"
            className="image-preview-thumb"
            src={pendingImage.previewUrl}
            alt="Vista previa"
          />
        )}
        <span className="image-preview-label">Foto lista para analizar con Zora</span>
        <button
          type="button"
          className="remove-img-btn"
          id="remove-img-btn"
          aria-label="Quitar foto"
          onClick={clearPendingImage}
        >
          ×
        </button>
      </div>

      <div className="composer-pill">
        <input
          ref={fileInputRef}
          type="file"
          id="image-input"
          accept="image/*"
          hidden
          onChange={(e) => void handleFileChange(e)}
        />
        <button
          type="button"
          className="attach-btn"
          id="attach-btn"
          aria-label="Adjuntar foto de testigo o pieza"
          title="Adjuntar foto"
          onClick={() => fileInputRef.current?.click()}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
        </button>

        <textarea
          ref={textareaRef}
          id="composer-input"
          className="composer-input"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Pregunta algo o sube una foto..."
        />

        <button
          type="button"
          className="send-btn"
          id="send-btn"
          aria-label="Enviar mensaje"
          disabled={busy}
          onClick={() => void submit()}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
        </button>
      </div>
    </footer>
  );
}

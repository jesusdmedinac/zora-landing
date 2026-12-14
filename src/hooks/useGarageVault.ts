import { useCallback, useEffect, useState } from 'react';
import type { ChatTurn, GarageCategory, GarageMemory } from '../lib/types';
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

export interface GarageVaultState {
  memories: GarageMemory[];
  history: ChatTurn[];
  activeVehicle: string;
  hydrated: boolean;
  saveVehicle: (name: string) => Promise<string>;
  remember: (category: GarageCategory, content: string) => Promise<GarageMemory>;
  removeMemory: (id: string) => Promise<void>;
  appendTurn: (turn: ChatTurn, persist?: boolean) => void;
  exportJson: () => Promise<string>;
  clearAll: () => Promise<void>;
}

export function useGarageVault(): GarageVaultState {
  const [memories, setMemories] = useState<GarageMemory[]>([]);
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [activeVehicle, setActiveVehicleState] = useState<string>('Tu vehículo');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [loadedMemories, loadedMessages, loadedVehicle] = await Promise.all([
        listMemories(),
        listMessages(),
        getActiveVehicle(),
      ]);
      if (!active) return;
      setMemories(loadedMemories);
      setHistory(loadedMessages);
      setActiveVehicleState(loadedVehicle);
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const saveVehicle = useCallback(async (name: string): Promise<string> => {
    const clean = name.trim() || 'Tu vehículo';
    await setActiveVehicle(clean);
    setActiveVehicleState(clean);
    return clean;
  }, []);

  const remember = useCallback(
    async (category: GarageCategory, content: string): Promise<GarageMemory> => {
      const entry = await addMemory(category, content);
      const refreshed = await listMemories();
      setMemories(refreshed);
      return entry;
    },
    [],
  );

  const removeMemory = useCallback(async (id: string): Promise<void> => {
    await deleteMemory(id);
    const refreshed = await listMemories();
    setMemories(refreshed);
  }, []);

  const appendTurn = useCallback((turn: ChatTurn, persist = true): void => {
    setHistory((prev) => [...prev, turn]);
    if (persist) {
      void saveMessage(turn);
    }
  }, []);

  const exportJson = useCallback(() => exportVaultJson(), []);

  const clearAll = useCallback(async (): Promise<void> => {
    await clearVault();
    setMemories([]);
    setHistory([]);
    setActiveVehicleState('Tu vehículo');
  }, []);

  return {
    memories,
    history,
    activeVehicle,
    hydrated,
    saveVehicle,
    remember,
    removeMemory,
    appendTurn,
    exportJson,
    clearAll,
  };
}

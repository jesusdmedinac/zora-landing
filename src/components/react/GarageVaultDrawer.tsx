import { useEffect, useState } from 'react';
import type { GarageMemory } from '../../lib/types';

interface GarageVaultDrawerProps {
  open: boolean;
  activeVehicle: string;
  memories: GarageMemory[];
  onClose: () => void;
  onSaveVehicle: (name: string) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onExportJson: () => Promise<void>;
  onClearVault: () => Promise<void>;
}

export function GarageVaultDrawer({
  open,
  activeVehicle,
  memories,
  onClose,
  onSaveVehicle,
  onDeleteMemory,
  onExportJson,
  onClearVault,
}: GarageVaultDrawerProps) {
  const [vehicleInput, setVehicleInput] = useState(activeVehicle);

  useEffect(() => {
    setVehicleInput(activeVehicle);
  }, [activeVehicle]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      <div
        className={open ? 'vault-backdrop is-open' : 'vault-backdrop'}
        id="vault-backdrop"
        aria-hidden={!open}
        onClick={onClose}
      />
      <aside
        className={open ? 'vault-drawer is-open' : 'vault-drawer'}
        id="vault-drawer"
        aria-hidden={!open}
        aria-label="Garaje Vault local"
      >
        <div className="vault-header">
          <strong>Garaje Vault (Local)</strong>
          <button
            type="button"
            className="sidebar-icon-btn"
            id="close-vault-btn"
            aria-label="Cerrar Vault"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="vault-body">
          <p className="sidebar-note">
            Tus datos viven únicamente en IndexedDB de este navegador. Puedes exportarlos o
            borrarlos en cualquier momento.
          </p>

          <div className="vault-vehicle-box">
            <input
              type="text"
              id="vault-vehicle-input"
              className="vault-vehicle-input"
              placeholder="Ej. Honda Civic 2018 2.0L"
              value={vehicleInput}
              onChange={(e) => setVehicleInput(e.target.value)}
            />
            <button
              type="button"
              className="icon-btn"
              id="save-vehicle-btn"
              onClick={() => void onSaveVehicle(vehicleInput)}
            >
              Guardar
            </button>
          </div>

          <div id="vault-memories-list">
            {memories.length === 0 ? (
              <p className="sidebar-note">
                Tu Garaje Vault está vacío. Cuando menciones tu auto, un cambio de aceite o un
                síntoma, Zora lo guardará aquí en tu navegador.
              </p>
            ) : (
              memories.map((mem) => (
                <div key={mem.id} className="vault-mem-item">
                  <div>
                    <div className="vault-mem-cat">{mem.category}</div>
                    <p className="vault-mem-text">{mem.content}</p>
                  </div>
                  <button
                    type="button"
                    className="sidebar-icon-btn"
                    aria-label="Eliminar memoria"
                    onClick={() => void onDeleteMemory(mem.id)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="vault-footer">
          <div className="vault-actions">
            <button type="button" id="export-vault-btn" onClick={() => void onExportJson()}>
              Exportar JSON
            </button>
            <button
              type="button"
              id="clear-vault-btn"
              className="danger"
              onClick={() => void onClearVault()}
            >
              Borrar datos
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

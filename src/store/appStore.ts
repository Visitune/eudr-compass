import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AppUIState {
  currentWorkspaceId?: string
  setCurrentWorkspace: (id: string) => void
  workspacePanelOpen: boolean
  lastBackupAt?: string
  markBackup: () => void
  setWorkspacePanelOpen: (open: boolean) => void
}

export const useAppStore = create<AppUIState>()(
  persist(
    (set) => ({
      currentWorkspaceId: undefined,
      setCurrentWorkspace: (id) => set({ currentWorkspaceId: id }),
      workspacePanelOpen: false,
      lastBackupAt: undefined,
      markBackup: () => set({ lastBackupAt: new Date().toISOString() }),
      setWorkspacePanelOpen: (open) => set({ workspacePanelOpen: open }),
    }),
    { name: 'eudr-compass-ui' },
  ),
)

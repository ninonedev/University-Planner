export interface Workspace {
  id: string;
  name: string;
  icon?: string;
  academicYear?: string;
  isArchived?: boolean;
  createdAt: number;
}

export interface WorkspaceContextType {
  workspaces: Workspace[];
  trashedWorkspaces: Workspace[];
  activeWorkspace: Workspace;
  switchWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string, icon?: string) => Workspace;
  renameWorkspace: (workspaceId: string, newName: string) => void;
  trashWorkspace: (workspaceId: string) => void;
  restoreWorkspace: (workspaceId: string) => void;
  permanentlyDeleteWorkspace: (workspaceId: string) => Promise<void>;
  emptyTrashedWorkspaces: () => Promise<void>;
  deleteWorkspace: (workspaceId: string) => Promise<void>;
  activeSubjectFocus: string | "all";
  setSubjectFocus: (subject: string | "all") => void;
}

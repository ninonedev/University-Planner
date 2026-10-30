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
  activeWorkspace: Workspace;
  switchWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string, icon?: string) => Workspace;
  renameWorkspace: (workspaceId: string, newName: string) => void;
  deleteWorkspace: (workspaceId: string) => void;
  activeSubjectFocus: string | "all";
  setSubjectFocus: (subject: string | "all") => void;
}

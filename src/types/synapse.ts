/**
 * SYNAPSE P2P COLLABORATIVE SYSTEM TYPES
 * 5-tier structural hierarchy:
 * Project -> Section -> TaskGroup -> Task -> Microtask
 */

export type UserRole = 'lead' | 'architect' | 'developer' | 'reviewer' | 'guest';
export type UserStatus = 'online' | 'busy' | 'away' | 'offline';

export interface UserProfile {
  id: string;
  name: string;
  avatarColor: string;
  avatarUrl?: string;
  role: UserRole;
  clientColor: string;
  status: UserStatus;
  lastActive: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  icon?: string;
  color: string;
  sectionIds: string[];
  ownerId: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, unknown>;
}

export interface Section {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  order: number;
  taskGroupIds: string[];
  color?: string;
  createdAt: number;
  updatedAt: number;
}

export interface TaskGroup {
  id: string;
  sectionId: string;
  projectId: string;
  title: string;
  order: number;
  collapsed: boolean;
  color?: string;
  tag?: string;
  taskIds: string[];
  createdAt: number;
  updatedAt: number;
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';

export interface CodeTaskPayload {
  language: 'typescript' | 'javascript' | 'python' | 'rust' | 'sql' | 'bash' | 'json' | 'html' | 'css' | string;
  code: string;
  filename?: string;
  runOutput?: string;
  testStatus?: 'untested' | 'running' | 'passing' | 'failing';
  diffOrigin?: string;
  lastExecutedAt?: number;
}

export interface WorkflowNode {
  id: string;
  taskId?: string;
  label: string;
  type: 'trigger' | 'action' | 'condition' | 'code_execution' | 'notification' | 'task_gate';
  position: { x: number; y: number };
  inputs: string[];
  outputs: string[];
  status: 'idle' | 'running' | 'success' | 'failed' | 'blocked';
  config: Record<string, unknown>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  condition?: string;
}

export interface Microtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  order: number;
  codeSnippet?: string;
  assigneeId?: string;
  completedAt?: number;
  createdAt: number;
}

export interface Task {
  id: string;
  groupId: string;
  sectionId: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  order: number;
  assigneeId?: string;
  dueDate?: string; // ISO date string
  tags: string[];
  microtaskIds: string[];
  codePayload?: CodeTaskPayload;
  workflowNodeId?: string;
  estimateMinutes?: number;
  actualMinutes?: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

// Presence & P2P WebRTC Awareness
export interface PeerPresence {
  user: UserProfile;
  cursor?: { x: number; y: number; sectionId?: string };
  activeTaskId?: string;
  typingIn?: string;
  lastPing: number;
}

export interface SyncRoomConfig {
  roomId: string;
  password?: string;
  signalingServers?: string[];
  enableIndexedDB?: boolean;
}

export interface CRDTSnapshot {
  projects: Record<string, Project>;
  sections: Record<string, Section>;
  taskGroups: Record<string, TaskGroup>;
  tasks: Record<string, Task>;
  microtasks: Record<string, Microtask>;
  workflowNodes: Record<string, WorkflowNode>;
  users: Record<string, UserProfile>;
}

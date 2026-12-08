import * as Y from 'yjs';
import { IndexeddbPersistence } from 'y-indexeddb';
import type {
  Project,
  Section,
  TaskGroup,
  Task,
  Microtask,
  WorkflowNode,
  UserProfile,
  CRDTSnapshot,
} from '../types/synapse';

// Create singleton root Yjs document
export const doc = new Y.Doc({
  gc: true,
});

// Configure IndexedDB persistence for offline-first state
export const indexeddbProvider = new IndexeddbPersistence('synapse-cyber-store', doc);

// Primary typed CRDT Collections
export const projectsMap = doc.getMap<Project>('projects');
export const sectionsMap = doc.getMap<Section>('sections');
export const groupsMap = doc.getMap<TaskGroup>('taskGroups');
export const tasksMap = doc.getMap<Task>('tasks');
export const microtasksMap = doc.getMap<Microtask>('microtasks');
export const workflowNodesMap = doc.getMap<WorkflowNode>('workflowNodes');
export const usersMap = doc.getMap<UserProfile>('users');
export const activityArray = doc.getArray<{ id: string; text: string; timestamp: number }>('activityLog');

// Undo/Redo Manager across task-related maps
export const undoManager = new Y.UndoManager([
  tasksMap,
  microtasksMap,
  groupsMap,
  sectionsMap,
  projectsMap,
]);

// Track persistence sync status
let isDbSynced = false;
const syncCallbacks: Array<(synced: boolean) => void> = [];

indexeddbProvider.on('synced', () => {
  isDbSynced = true;
  syncCallbacks.forEach((cb) => cb(true));
});

/**
 * Creates a clean, empty initial project & section for a newly created account (no demo tasks).
 */
export function ensureWorkspaceInitialized(workspaceName: string, ownerName: string) {
  if (projectsMap.size > 0) return;
  doc.transact(() => {
    const projectId = `proj-${Date.now()}`;
    const sectionId = `sec-${Date.now()}`;
    const groupId = `grp-${Date.now()}`;

    projectsMap.set(projectId, {
      id: projectId,
      title: workspaceName.trim() || 'My Workspace',
      description: `Created by ${ownerName || 'Owner'}`,
      color: '#06b6d4',
      sectionIds: [sectionId],
      ownerId: 'usr-local',
      archived: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    sectionsMap.set(sectionId, {
      id: sectionId,
      projectId,
      title: 'General',
      order: 1,
      taskGroupIds: [groupId],
      color: '#06b6d4',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    groupsMap.set(groupId, {
      id: groupId,
      sectionId,
      projectId,
      title: 'Tasks',
      order: 1,
      collapsed: false,
      taskIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });
}

/**
 * Clears all local CRDT collections (used when signing out / switching accounts).
 */
export function clearLocalWorkspace() {
  doc.transact(() => {
    projectsMap.clear();
    sectionsMap.clear();
    groupsMap.clear();
    tasksMap.clear();
    microtasksMap.clear();
    workflowNodesMap.clear();
    usersMap.clear();
    if (activityArray.length > 0) {
      activityArray.delete(0, activityArray.length);
    }
  });
}

export function onPersistenceSynced(callback: (synced: boolean) => void): () => void {
  if (isDbSynced) {
    callback(true);
  }
  syncCallbacks.push(callback);
  return () => {
    const idx = syncCallbacks.indexOf(callback);
    if (idx !== -1) syncCallbacks.splice(idx, 1);
  };
}

/**
 * Returns a complete snapshot of all maps
 */
export function getCRDTSnapshot(): CRDTSnapshot {
  const projects: Record<string, Project> = {};
  projectsMap.forEach((val, key) => {
    projects[key] = val;
  });

  const sections: Record<string, Section> = {};
  sectionsMap.forEach((val, key) => {
    sections[key] = val;
  });

  const taskGroups: Record<string, TaskGroup> = {};
  groupsMap.forEach((val, key) => {
    taskGroups[key] = val;
  });

  const tasks: Record<string, Task> = {};
  tasksMap.forEach((val, key) => {
    tasks[key] = val;
  });

  const microtasks: Record<string, Microtask> = {};
  microtasksMap.forEach((val, key) => {
    microtasks[key] = val;
  });

  const workflowNodes: Record<string, WorkflowNode> = {};
  workflowNodesMap.forEach((val, key) => {
    workflowNodes[key] = val;
  });

  const users: Record<string, UserProfile> = {};
  usersMap.forEach((val, key) => {
    users[key] = val;
  });

  return { projects, sections, taskGroups, tasks, microtasks, workflowNodes, users };
}

/**
 * Observable subscription for any change across the document
 */
export function subscribeToDoc(listener: (snapshot: CRDTSnapshot) => void): () => void {
  const handler = () => {
    listener(getCRDTSnapshot());
  };

  doc.on('update', handler);
  // Initial emission
  handler();

  return () => {
    doc.off('update', handler);
  };
}

/**
 * Seed initial cyber project structure if database is brand new
 */
export function seedDemoCyberProject() {
  doc.transact(() => {
    const projectId = 'proj-core-01';
    const section1Id = 'sec-neural-01';
    const section2Id = 'sec-security-02';
    const group1Id = 'grp-stream-01';
    const group2Id = 'grp-crypto-02';
    const task1Id = 'task-p2p-webrtc';
    const task2Id = 'task-crypto-gcm';
    const micro1Id = 'micro-dtls-setup';
    const micro2Id = 'micro-ice-stun';
    const node1Id = 'node-webrtc-trigger';

    // 1. Project
    projectsMap.set(projectId, {
      id: projectId,
      title: 'SYNAPSE Core // Decentralized Runtime',
      description: 'Distributed zero-knowledge collaboration substrate with CRDT state resolution.',
      icon: 'zap',
      color: '#00f2fe',
      sectionIds: [section1Id, section2Id],
      ownerId: 'usr-local-lead',
      archived: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // 2. Sections
    sectionsMap.set(section1Id, {
      id: section1Id,
      projectId,
      title: 'Phase 01: P2P Swarm Fabric',
      description: 'WebRTC DataChannels with decentralized signaling',
      order: 1,
      taskGroupIds: [group1Id],
      color: '#00f2fe',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    sectionsMap.set(section2Id, {
      id: section2Id,
      projectId,
      title: 'Phase 02: Zero-Knowledge Shield',
      description: 'Client-side AES-GCM 256 + PBKDF2 encryption',
      order: 2,
      taskGroupIds: [group2Id],
      color: '#05ffa1',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // 3. Task Groups
    groupsMap.set(group1Id, {
      id: group1Id,
      sectionId: section1Id,
      projectId,
      title: 'DataChannel Protocol Engine',
      order: 1,
      collapsed: false,
      tag: 'WEBRTC',
      color: '#00f2fe',
      taskIds: [task1Id],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    groupsMap.set(group2Id, {
      id: group2Id,
      sectionId: section2Id,
      projectId,
      title: 'Key Derivation & In-Memory Shield',
      order: 1,
      collapsed: false,
      tag: 'CRYPTO',
      color: '#05ffa1',
      taskIds: [task2Id],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // 4. Tasks
    tasksMap.set(task1Id, {
      id: task1Id,
      groupId: group1Id,
      sectionId: section1Id,
      projectId,
      title: 'Calibrate WebRTC Mesh DataChannels with room heartbeat',
      description: 'Establish mesh topology across connecting peers with auto-recovery and presence ping.',
      status: 'in_progress',
      priority: 'critical',
      order: 1,
      tags: ['networking', 'webrtc', 'p2p'],
      microtaskIds: [micro1Id, micro2Id],
      estimateMinutes: 45,
      actualMinutes: 15,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      workflowNodeId: node1Id,
      codePayload: {
        language: 'typescript',
        filename: 'channel_handshake.ts',
        code: `export async function initiateMeshConnection(peerId: string) {\n  const channel = peerConnection.createDataChannel('synapse-feed', {\n    ordered: true,\n  });\n  console.log('[P2P] Channel active:', peerId);\n  return channel;\n}`,
        testStatus: 'passing',
      },
    });

    tasksMap.set(task2Id, {
      id: task2Id,
      groupId: group2Id,
      sectionId: section2Id,
      projectId,
      title: 'Deploy PBKDF2 100k rounds + AES-GCM 256-bit encryption pipeline',
      description: 'Zero-knowledge encryption for all room payloads before WebRTC transit.',
      status: 'done',
      priority: 'high',
      order: 2,
      tags: ['security', 'crypto', 'zero-knowledge'],
      microtaskIds: [],
      estimateMinutes: 60,
      actualMinutes: 40,
      createdAt: Date.now() - 3600000,
      updatedAt: Date.now(),
      completedAt: Date.now(),
    });

    // 5. Microtasks
    microtasksMap.set(micro1Id, {
      id: micro1Id,
      taskId: task1Id,
      title: 'Verify STUN fallback candidates in signaling handshake',
      completed: true,
      order: 1,
      createdAt: Date.now(),
      completedAt: Date.now(),
    });

    microtasksMap.set(micro2Id, {
      id: micro2Id,
      taskId: task1Id,
      title: 'Implement exponential backoff reconnect logic',
      completed: false,
      order: 2,
      createdAt: Date.now(),
    });

    // Workflow Node
    workflowNodesMap.set(node1Id, {
      id: node1Id,
      taskId: task1Id,
      label: 'Peer Handshake Listener',
      type: 'trigger',
      position: { x: 120, y: 180 },
      inputs: [],
      outputs: ['node-crypto-verify'],
      status: 'running',
      config: { timeoutMs: 5000, retryLimit: 3 },
    });

    activityArray.push([
      {
        id: 'act-01',
        text: 'Initial CRDT project state created with 5-tier architecture.',
        timestamp: Date.now(),
      },
    ]);
  });
}

// Atomic Mutation Helpers
export function upsertTask(task: Task) {
  doc.transact(() => {
    task.updatedAt = Date.now();
    tasksMap.set(task.id, task);

    // ensure group links taskId
    const group = groupsMap.get(task.groupId);
    if (group && !group.taskIds.includes(task.id)) {
      groupsMap.set(task.groupId, {
        ...group,
        taskIds: [...group.taskIds, task.id],
        updatedAt: Date.now(),
      });
    }
  });
}

export function deleteTask(taskId: string) {
  doc.transact(() => {
    const task = tasksMap.get(taskId);
    if (task) {
      // remove microtasks
      task.microtaskIds.forEach((mId) => microtasksMap.delete(mId));
      // unlink from group
      const group = groupsMap.get(task.groupId);
      if (group) {
        groupsMap.set(task.groupId, {
          ...group,
          taskIds: group.taskIds.filter((id) => id !== taskId),
          updatedAt: Date.now(),
        });
      }
      tasksMap.delete(taskId);
    }
  });
}

export function upsertMicrotask(micro: Microtask) {
  doc.transact(() => {
    microtasksMap.set(micro.id, micro);
    const parentTask = tasksMap.get(micro.taskId);
    if (parentTask && !parentTask.microtaskIds.includes(micro.id)) {
      tasksMap.set(parentTask.id, {
        ...parentTask,
        microtaskIds: [...parentTask.microtaskIds, micro.id],
        updatedAt: Date.now(),
      });
    }
  });
}

export function toggleMicrotask(microId: string) {
  doc.transact(() => {
    const micro = microtasksMap.get(microId);
    if (micro) {
      const nextCompleted = !micro.completed;
      microtasksMap.set(microId, {
        ...micro,
        completed: nextCompleted,
        completedAt: nextCompleted ? Date.now() : undefined,
      });
    }
  });
}

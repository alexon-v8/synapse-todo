import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Layers,
  Lock,
  Unlock,
  CheckCircle2,
  Code2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Trash2,
  Sparkles,
} from 'lucide-react';
import {
  subscribeToDoc,
  upsertTask,
} from '../../services/crdt';
import type { Task, Microtask } from '../../types/synapse';
import { CodeEditorDrawer } from '../code/CodeEditorDrawer';

interface DependencyEdge {
  id: string;
  sourceTaskId: string;
  targetTaskId: string;
  type: 'lock_until_done' | 'trigger';
}

interface CanvasNode {
  task: Task;
  x: number;
  y: number;
  progressPercent: number;
  isLocked: boolean;
  lockingParentTask?: Task;
}

export const FlowView: React.FC = () => {
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [microtasks, setMicrotasks] = useState<Record<string, Microtask>>({});
  const [edges, setEdges] = useState<DependencyEdge[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [codeDrawerTaskId, setCodeDrawerTaskId] = useState<string | null>(null);

  const [pan, setPan] = useState({ x: 100, y: 100 });
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [draggingWire, setDraggingWire] = useState<{
    sourceTaskId: string;
    sourceHandlePos: { x: number; y: number };
    currentPos: { x: number; y: number };
  } | null>(null);

  const [draggingNode, setDraggingNode] = useState<{
    taskId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'in_progress' | 'done'>('all');

  const canvasRef = useRef<HTMLDivElement>(null);
  const nodePositions = useRef<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    const unsubscribe = subscribeToDoc((snapshot) => {
      setTasks({ ...snapshot.tasks });
      setMicrotasks({ ...snapshot.microtasks });

      Object.keys(snapshot.tasks).forEach((taskId, index) => {
        if (!nodePositions.current[taskId]) {
          nodePositions.current[taskId] = {
            x: 80 + (index % 3) * 360,
            y: 80 + Math.floor(index / 3) * 260,
          };
        }
      });

      if (edges.length === 0 && Object.keys(snapshot.tasks).length >= 2) {
        const taskList = Object.values(snapshot.tasks);
        if (taskList.length >= 2) {
          const initialEdge: DependencyEdge = {
            id: `edge-${taskList[0].id}-${taskList[1].id}`,
            sourceTaskId: taskList[0].id,
            targetTaskId: taskList[1].id,
            type: 'lock_until_done',
          };
          setEdges([initialEdge]);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const getTaskProgress = useCallback(
    (task: Task): number => {
      if (task.status === 'done') return 100;

      if (task.microtaskIds && task.microtaskIds.length > 0) {
        const relevantMicros = task.microtaskIds.map((id) => microtasks[id]).filter(Boolean);
        if (relevantMicros.length > 0) {
          const completedCount = relevantMicros.filter((m) => m.completed).length;
          return Math.round((completedCount / relevantMicros.length) * 100);
        }
      }

      if (task.codePayload) {
        if (task.codePayload.testStatus === 'passing') return 100;
        if (task.codePayload.testStatus === 'failing') return 50;
      }

      if (task.status === 'in_progress') return 40;
      return 0;
    },
    [microtasks]
  );

  const canvasNodes: CanvasNode[] = Object.values(tasks)
    .filter((task) => statusFilter === 'all' || task.status === statusFilter)
    .map((task) => {
      const pos = nodePositions.current[task.id] || { x: 100, y: 100 };
      const progress = getTaskProgress(task);

      const incomingEdges = edges.filter((e) => e.targetTaskId === task.id);
      let isLocked = false;
      let lockingParentTask: Task | undefined;

      for (const edge of incomingEdges) {
        const parentTask = tasks[edge.sourceTaskId];
        if (parentTask) {
          const parentProgress = getTaskProgress(parentTask);
          if (parentProgress < 100) {
            isLocked = true;
            lockingParentTask = parentTask;
            break;
          }
        }
      }

      return {
        task,
        x: pos.x,
        y: pos.y,
        progressPercent: progress,
        isLocked,
        lockingParentTask,
      };
    });

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current || (e.target as HTMLElement).tagName === 'svg') {
      setIsPanning(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    } else if (draggingNode) {
      const newX = (e.clientX - pan.x) / zoom - draggingNode.offsetX;
      const newY = (e.clientY - pan.y) / zoom - draggingNode.offsetY;
      nodePositions.current[draggingNode.taskId] = { x: newX, y: newY };
      setTasks({ ...tasks });
    } else if (draggingWire) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        setDraggingWire({
          ...draggingWire,
          currentPos: {
            x: (e.clientX - rect.left - pan.x) / zoom,
            y: (e.clientY - rect.top - pan.y) / zoom,
          },
        });
      }
    }
  };

  const handleCanvasMouseUp = () => {
    setIsPanning(false);
    setDraggingNode(null);
    setDraggingWire(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const newZoom = Math.min(Math.max(zoom * zoomFactor, 0.4), 2.2);
    setZoom(newZoom);
  };

  const handleStartWireDrag = (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation();
    const pos = nodePositions.current[taskId] || { x: 0, y: 0 };
    const handlePos = { x: pos.x + 290, y: pos.y + 90 };

    setDraggingWire({
      sourceTaskId: taskId,
      sourceHandlePos: handlePos,
      currentPos: handlePos,
    });
  };

  const handleDropWire = (e: React.MouseEvent, targetTaskId: string) => {
    e.stopPropagation();
    if (!draggingWire) return;

    if (draggingWire.sourceTaskId === targetTaskId) {
      setDraggingWire(null);
      return;
    }

    const exists = edges.some(
      (edge) =>
        edge.sourceTaskId === draggingWire.sourceTaskId && edge.targetTaskId === targetTaskId
    );

    if (!exists) {
      const newEdge: DependencyEdge = {
        id: `edge-${draggingWire.sourceTaskId}-${targetTaskId}-${Date.now()}`,
        sourceTaskId: draggingWire.sourceTaskId,
        targetTaskId: targetTaskId,
        type: 'lock_until_done',
      };
      setEdges([...edges, newEdge]);
    }

    setDraggingWire(null);
  };

  const handleDeleteEdge = (edgeId: string) => {
    setEdges(edges.filter((e) => e.id !== edgeId));
  };

  const handleAutoLayout = () => {
    const list = Object.values(tasks);
    list.forEach((task, index) => {
      nodePositions.current[task.id] = {
        x: 100 + (index % 3) * 380,
        y: 100 + Math.floor(index / 3) * 280,
      };
    });
    setTasks({ ...tasks });
    setPan({ x: 80, y: 80 });
    setZoom(1);
  };

  const handleToggleDone = (task: Task) => {
    const nextStatus = task.status === 'done' ? 'in_progress' : 'done';
    const updated: Task = {
      ...task,
      status: nextStatus,
      completedAt: nextStatus === 'done' ? Date.now() : undefined,
      updatedAt: Date.now(),
    };
    upsertTask(updated);
  };

  return (
    <div className="relative w-full h-full min-h-[640px] flex-1 bg-slate-50 dark:bg-[#090b10] overflow-hidden select-none transition-colors">
      <div className="absolute top-4 left-4 z-20 flex items-center gap-3 bg-white/90 dark:bg-[#10141d]/90 border border-slate-200 dark:border-slate-800 backdrop-blur-md px-4 py-2 rounded-xl shadow-sm font-mono text-xs">
        <div className="flex items-center gap-2 pr-3 border-r border-slate-200 dark:border-slate-800 text-cyan-600 dark:text-cyan-400 font-bold">
          <Layers className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span>FLOW CANVAS</span>
        </div>

        <div className="flex items-center gap-1">
          {(['all', 'todo', 'in_progress', 'done'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={`px-2.5 py-1 rounded capitalize text-[11px] transition-colors ${
                statusFilter === filter
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {filter === 'all' ? 'All Tasks' : filter.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="text-slate-500 dark:text-slate-400 text-[11px] pl-2 border-l border-slate-200 dark:border-slate-800 hidden md:block">
          Drag handles to wire dependencies (locks Task until source is 100%)
        </div>
      </div>

      <div className="absolute bottom-6 right-6 z-20 flex items-center gap-1.5 bg-white/90 dark:bg-[#10141d]/90 border border-slate-200 dark:border-slate-800 backdrop-blur-md p-1.5 rounded-xl shadow-lg">
        <button
          onClick={() => setZoom(Math.min(zoom + 0.15, 2.2))}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => setZoom(Math.max(zoom - 0.15, 0.4))}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            setZoom(1);
            setPan({ x: 100, y: 100 });
          }}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Reset Zoom & Pan"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={handleAutoLayout}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-cyan-500/15 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors border border-slate-200 dark:border-slate-700"
          title="Auto arrange nodes"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span>Auto Layout</span>
        </button>
      </div>

      <div
        ref={canvasRef}
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onWheel={handleWheel}
        className="w-full h-full cursor-grab active:cursor-grabbing relative overflow-hidden"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, rgba(0, 242, 254, 0.12) 1.5px, transparent 0)`,
          backgroundSize: `${32 * zoom}px ${32 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        <div
          className="absolute inset-0 origin-top-left pointer-events-none"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <svg className="absolute inset-0 w-[5000px] h-[5000px] overflow-visible pointer-events-auto">
            <defs>
              <linearGradient id="wireGradientUnlocked" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#00f2fe" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#05ffa1" stopOpacity="0.9" />
              </linearGradient>
              <linearGradient id="wireGradientLocked" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ff0055" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#ffaa00" stopOpacity="0.8" />
              </linearGradient>
              <marker id="arrowhead-cyan" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <polygon points="0 1, 8 4, 0 7" fill="#00f2fe" />
              </marker>
              <marker id="arrowhead-rose" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <polygon points="0 1, 8 4, 0 7" fill="#ff0055" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const sourcePos = nodePositions.current[edge.sourceTaskId] || { x: 100, y: 100 };
              const targetPos = nodePositions.current[edge.targetTaskId] || { x: 400, y: 100 };
              const x1 = sourcePos.x + 290;
              const y1 = sourcePos.y + 90;
              const x2 = targetPos.x;
              const y2 = targetPos.y + 90;
              const dx = Math.max(Math.abs(x2 - x1) * 0.5, 60);
              const pathData = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
              const sourceTask = tasks[edge.sourceTaskId];
              const isSourceDone = sourceTask ? getTaskProgress(sourceTask) === 100 : false;
              const strokeColor = isSourceDone ? 'url(#wireGradientUnlocked)' : 'url(#wireGradientLocked)';
              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              return (
                <g key={edge.id} className="group">
                  <path d={pathData} fill="none" stroke="transparent" strokeWidth="16" className="cursor-pointer" />
                  <path
                    d={pathData}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2.5"
                    strokeDasharray={isSourceDone ? undefined : '6 4'}
                    markerEnd={isSourceDone ? 'url(#arrowhead-cyan)' : 'url(#arrowhead-rose)'}
                    className="transition-all duration-300 filter drop-shadow group-hover:stroke-[3.5px]"
                  />
                  <foreignObject x={midX - 55} y={midY - 14} width="110" height="28" className="overflow-visible pointer-events-auto">
                    <div className="flex items-center justify-between px-2 py-0.5 rounded-full bg-white/95 dark:bg-[#090b10]/95 border border-slate-200 dark:border-slate-700 shadow-lg text-[10px] font-mono">
                      <span className={`flex items-center gap-1 ${isSourceDone ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isSourceDone ? (
                          <>
                            <Unlock className="w-3 h-3" />
                            <span>Passed</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>Locks</span>
                          </>
                        )}
                      </span>
                      <button
                        onClick={() => handleDeleteEdge(edge.id)}
                        className="text-slate-500 hover:text-rose-400 transition-colors p-0.5 ml-1"
                        title="Disconnect dependency wire"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </foreignObject>
                </g>
              );
            })}

            {draggingWire && (
              <g>
                {(() => {
                  const x1 = draggingWire.sourceHandlePos.x;
                  const y1 = draggingWire.sourceHandlePos.y;
                  const x2 = draggingWire.currentPos.x;
                  const y2 = draggingWire.currentPos.y;
                  const dx = Math.max(Math.abs(x2 - x1) * 0.5, 40);
                  const path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                  return (
                    <path
                      d={path}
                      fill="none"
                      stroke="#00f2fe"
                      strokeWidth="2.5"
                      strokeDasharray="4 4"
                      className="animate-pulse"
                      markerEnd="url(#arrowhead-cyan)"
                    />
                  );
                })()}
              </g>
            )}
          </svg>

          <div className="absolute inset-0 pointer-events-auto">
            {canvasNodes.map((node) => {
              const { task, x, y, progressPercent, isLocked, lockingParentTask } = node;
              const hasCode = !!task.codePayload;
              const isSelected = selectedTaskId === task.id;

              return (
                <div
                  key={task.id}
                  style={{ transform: `translate(${x}px, ${y}px)`, width: '290px' }}
                  onClick={() => setSelectedTaskId(task.id)}
                  onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest('button, .handle')) return;
                    setDraggingNode({
                      taskId: task.id,
                      offsetX: (e.clientX - pan.x) / zoom - x,
                      offsetY: (e.clientY - pan.y) / zoom - y,
                    });
                  }}
                  className={`absolute rounded-xl bg-white/95 dark:bg-[#10141d]/95 border transition-shadow duration-200 cursor-move backdrop-blur-xl ${
                    isSelected
                      ? 'border-cyan-500 ring-2 ring-cyan-500/30 shadow-md'
                      : isLocked
                      ? 'border-rose-500/60 shadow-lg'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm'
                  }`}
                >
                  <div
                    onMouseUp={(e) => handleDropWire(e, task.id)}
                    className="handle absolute -left-3 top-[80px] w-6 h-6 rounded-full bg-white dark:bg-[#090b10] border-2 border-cyan-500 flex items-center justify-center cursor-crosshair group hover:scale-125 transition-transform z-30"
                    title="Input Port: Connect incoming prerequisite dependencies here"
                  >
                    <div className="w-2 h-2 rounded-full bg-cyan-500 group-hover:bg-cyan-300 animate-pulse" />
                  </div>

                  <div
                    onMouseDown={(e) => handleStartWireDrag(e, task.id)}
                    className="handle absolute -right-3 top-[80px] w-6 h-6 rounded-full bg-white dark:bg-[#090b10] border-2 border-emerald-500 flex items-center justify-center cursor-crosshair group hover:scale-125 transition-transform z-30"
                    title="Output Port: Drag to another task to establish dependency lock"
                  >
                    <div className="w-2 h-2 rounded-full bg-emerald-500 group-hover:bg-emerald-300" />
                  </div>

                  <div className="p-3.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                          task.priority === 'critical'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                            : task.priority === 'high'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                            : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30'
                        }`}
                      >
                        {task.priority}
                      </span>

                      {isLocked ? (
                        <span className="flex items-center gap-1 text-[11px] font-mono text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800/60 font-semibold animate-pulse">
                          <Lock className="w-3 h-3 text-rose-500 dark:text-rose-400" />
                          LOCKED
                        </span>
                      ) : progressPercent === 100 ? (
                        <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60 font-semibold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                          DONE
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                          {task.status.replace('_', ' ')}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-relaxed">
                      {task.title}
                    </h3>
                  </div>

                  {isLocked && lockingParentTask && (
                    <div className="px-3.5 py-2 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/60 text-[11px] font-mono text-rose-700 dark:text-rose-300 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                      <div className="truncate">
                        Waiting on: <span className="font-bold">{lockingParentTask.title}</span> ({getTaskProgress(lockingParentTask)}%)
                      </div>
                    </div>
                  )}

                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-slate-500 dark:text-slate-400">Progress</span>
                      <span
                        className={
                          progressPercent === 100
                            ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                            : progressPercent > 0
                            ? 'text-cyan-600 dark:text-cyan-400 font-bold'
                            : 'text-slate-500'
                        }
                      >
                        {progressPercent}%
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#090b10] overflow-hidden border border-slate-200 dark:border-slate-800">
                      <div
                        className={`h-full transition-all duration-300 ${
                          progressPercent === 100
                            ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                            : 'bg-gradient-to-r from-cyan-500 to-violet-500'
                        }`}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      {hasCode ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setCodeDrawerTaskId(task.id);
                          }}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 text-[11px] font-mono font-medium transition-colors"
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>Code Editor</span>
                        </button>
                      ) : (
                        <div className="text-[10px] font-mono text-slate-500">
                          {task.microtaskIds?.length || 0} Microtasks
                        </div>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleDone(task);
                        }}
                        disabled={isLocked}
                        className={`p-1.5 rounded text-xs transition-colors ${
                          isLocked
                            ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                            : task.status === 'done'
                            ? 'text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        title={
                          isLocked
                            ? 'Task is locked by an incomplete prerequisite'
                            : 'Toggle task completion'
                        }
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {codeDrawerTaskId && tasks[codeDrawerTaskId] && (
        <CodeEditorDrawer
          isOpen={true}
          task={tasks[codeDrawerTaskId]}
          onClose={() => setCodeDrawerTaskId(null)}
          onProgressUpdate={() => {}}
        />
      )}
    </div>
  );
};
export default FlowView;

"use client";

import { CheckCircleIcon, ClockIcon } from "@heroicons/react/24/outline";

// Задача в том виде, в каком её возвращает getTasks(user)
export type Task = {
  id: bigint;
  text: string;
  done: boolean;
  createdAt: bigint;
  completedAt: bigint;
};

// Время блока (секунды) -> дата и время по-русски
export const formatTime = (ts: bigint) => new Date(Number(ts) * 1000).toLocaleString("ru-RU");

type TaskListProps = {
  tasks: readonly Task[];
  // если передан, у невыполненных задач появляется кнопка «Выполнено»
  onComplete?: (id: bigint) => void;
  // номер задачи, для которой сейчас идёт транзакция
  completingId?: bigint | null;
  emptyText: string;
};

export const TaskList = ({ tasks, onComplete, completingId, emptyText }: TaskListProps) => {
  if (tasks.length === 0) {
    return <p className="m-0 text-center opacity-60 py-6">{emptyText}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {tasks.map(task => {
        const isCompleting = completingId === task.id;
        return (
          <li
            key={task.id.toString()}
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              task.done ? "border-success/40 bg-success/10" : "border-base-300 bg-base-100"
            }`}
          >
            {task.done ? (
              <CheckCircleIcon className="h-6 w-6 shrink-0 text-success" />
            ) : (
              <ClockIcon className="h-6 w-6 shrink-0 opacity-50" />
            )}

            <div className="grow min-w-0">
              <p className={`m-0 break-words ${task.done ? "line-through opacity-70" : "font-medium"}`}>
                <span className="opacity-50 mr-2">#{task.id.toString()}</span>
                {task.text}
              </p>
              <p className="m-0 text-xs opacity-60 mt-1">
                Добавлена: {formatTime(task.createdAt)}
                {task.done && <> · Выполнена: {formatTime(task.completedAt)}</>}
              </p>
            </div>

            {onComplete && !task.done && (
              <button
                className="btn btn-sm btn-success shrink-0"
                onClick={() => onComplete(task.id)}
                disabled={completingId !== null && completingId !== undefined}
              >
                {isCompleting ? <span className="loading loading-spinner loading-xs" /> : "Выполнено"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};

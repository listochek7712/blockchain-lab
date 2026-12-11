"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Address } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { useAccount } from "wagmi";
import { TaskList } from "~~/components/todo/TaskList";
import { useScaffoldReadContract, useScaffoldWriteContract, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { getParsedError } from "~~/utils/scaffold-eth";

const MAX_TEXT_BYTES = 200; // то же ограничение, что в контракте (MAX_TEXT_BYTES)

type Filter = "all" | "active" | "done";

// Состояние последней транзакции для блока «Статус транзакции»
type TxState =
  | { kind: "idle" }
  | { kind: "pending"; action: string }
  | { kind: "success"; action: string; hash: string; block?: bigint }
  | { kind: "error"; action: string; message: string };

const Home: NextPage = () => {
  const { address: connectedAddress } = useAccount();
  const { targetNetwork } = useTargetNetwork();

  // READ: список задач и статистика подключённого пользователя
  // (пока кошелёк не подключён, аргумент undefined и запрос не выполняется)
  const { data: tasks, refetch: refetchTasks } = useScaffoldReadContract({
    contractName: "TodoList",
    functionName: "getTasks",
    args: [connectedAddress],
    watch: true,
  });
  const { data: stats, refetch: refetchStats } = useScaffoldReadContract({
    contractName: "TodoList",
    functionName: "getStats",
    args: [connectedAddress],
    watch: true,
  });
  const total = stats ? Number(stats[0]) : 0;
  const completed = stats ? Number(stats[1]) : 0;

  // WRITE: addTask и completeTask
  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "TodoList" });
  const [tx, setTx] = useState<TxState>({ kind: "idle" });
  const [completingId, setCompletingId] = useState<bigint | null>(null);

  const [text, setText] = useState("");
  const textBytes = new TextEncoder().encode(text.trim()).length;
  const textError =
    text.trim() === ""
      ? null
      : textBytes > MAX_TEXT_BYTES
        ? `Слишком длинно: ${textBytes} из ${MAX_TEXT_BYTES} байт`
        : null;
  const isBusy = tx.kind === "pending";
  const canAdd = !!connectedAddress && text.trim() !== "" && !textError && !isBusy;

  const [filter, setFilter] = useState<Filter>("all");
  const visibleTasks = useMemo(() => {
    const list = [...(tasks ?? [])].reverse(); // новые задачи сверху
    if (filter === "active") return list.filter(t => !t.done);
    if (filter === "done") return list.filter(t => t.done);
    return list;
  }, [tasks, filter]);

  // Общая обёртка: отправить транзакцию и показать её статус
  async function sendTx(action: string, send: (onConfirm: (block: bigint) => void) => Promise<string | undefined>) {
    setTx({ kind: "pending", action });
    let block: bigint | undefined;
    try {
      const hash = await send(b => (block = b));
      if (!hash) {
        setTx({ kind: "error", action, message: "Транзакция не отправлена: проверьте подключение кошелька и сеть" });
        return false;
      }
      setTx({ kind: "success", action, hash, block });
      // сразу перечитываем данные, не дожидаясь следующего опроса сети
      await Promise.all([refetchTasks(), refetchStats()]);
      return true;
    } catch (e) {
      setTx({ kind: "error", action, message: getParsedError(e) });
      return false;
    }
  }

  async function handleAdd() {
    if (!canAdd) return;
    const ok = await sendTx("Добавление задачи", onConfirm =>
      writeContractAsync(
        { functionName: "addTask", args: [text.trim()] },
        { onBlockConfirmation: receipt => onConfirm(receipt.blockNumber) },
      ),
    );
    if (ok) setText("");
  }

  async function handleComplete(id: bigint) {
    setCompletingId(id);
    await sendTx(`Отметка задачи #${id} как выполненной`, onConfirm =>
      writeContractAsync(
        { functionName: "completeTask", args: [id] },
        { onBlockConfirmation: receipt => onConfirm(receipt.blockNumber) },
      ),
    );
    setCompletingId(null);
  }

  return (
    <div className="flex flex-col items-center grow py-10 px-4">
      <div className="w-full max-w-3xl flex flex-col gap-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-2">TODO-лист в блокчейне</h1>
          <p className="m-0 opacity-70">Каждая задача и отметка о выполнении записываются в смарт-контракт TodoList</p>
        </div>

        {!connectedAddress ? (
          <div className="alert alert-warning justify-center">
            Подключите кошелёк MetaMask кнопкой «Connect Wallet» в правом верхнем углу
          </div>
        ) : (
          <>
            {/* READ: владелец списка и статистика */}
            <div className="card bg-base-100 shadow-md">
              <div className="card-body gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">Мой список:</span>
                  <Address address={connectedAddress} chain={targetNetwork} />
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-base-200 p-3">
                    <div className="text-3xl font-bold">{total}</div>
                    <div className="text-sm opacity-70">всего</div>
                  </div>
                  <div className="rounded-xl bg-success/15 p-3">
                    <div className="text-3xl font-bold text-success">{completed}</div>
                    <div className="text-sm opacity-70">выполнено</div>
                  </div>
                  <div className="rounded-xl bg-warning/15 p-3">
                    <div className="text-3xl font-bold">{total - completed}</div>
                    <div className="text-sm opacity-70">осталось</div>
                  </div>
                </div>
                <progress className="progress progress-success w-full" value={completed} max={total || 1} />
              </div>
            </div>

            {/* WRITE: добавить задачу */}
            <div className="card bg-base-100 shadow-md">
              <div className="card-body gap-3">
                <h2 className="card-title">Новая задача</h2>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    className={`input input-bordered grow ${textError ? "input-error" : ""}`}
                    placeholder="Например: сдать итоговый проект"
                    value={text}
                    onChange={e => setText(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleAdd()}
                    disabled={isBusy}
                  />
                  <button className="btn btn-primary" onClick={handleAdd} disabled={!canAdd}>
                    Добавить
                  </button>
                </div>
                <p className={`m-0 text-xs ${textError ? "text-error" : "opacity-60"}`}>
                  {textError ?? `${textBytes} / ${MAX_TEXT_BYTES} байт (русская буква - 2 байта)`}
                </p>
              </div>
            </div>

            {/* Статус последней транзакции */}
            <TxStatus tx={tx} isSigning={isPending} onClose={() => setTx({ kind: "idle" })} />

            {/* READ: список задач */}
            <div className="card bg-base-100 shadow-md">
              <div className="card-body gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="card-title">Мои задачи</h2>
                  <div className="join">
                    {(
                      [
                        ["all", "Все"],
                        ["active", "Активные"],
                        ["done", "Выполненные"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        className={`btn btn-sm join-item ${filter === value ? "btn-active btn-neutral" : ""}`}
                        onClick={() => setFilter(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <TaskList
                  tasks={visibleTasks}
                  onComplete={handleComplete}
                  completingId={completingId}
                  emptyText={total === 0 ? "Задач пока нет - добавьте первую" : "В этом фильтре задач нет"}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

// Блок статуса: загрузка / успех / ошибка
const TxStatus = ({ tx, isSigning, onClose }: { tx: TxState; isSigning: boolean; onClose: () => void }) => {
  if (tx.kind === "idle") return null;

  if (tx.kind === "pending") {
    return (
      <div className="alert alert-info flex">
        <span className="loading loading-spinner" />
        <div>
          <p className="m-0 font-semibold">{tx.action}: транзакция выполняется</p>
          <p className="m-0 text-sm">
            {isSigning ? "Подтвердите транзакцию в MetaMask" : "Транзакция отправлена, ждём включения в блок"}
          </p>
        </div>
      </div>
    );
  }

  if (tx.kind === "success") {
    return (
      <div className="alert alert-success flex">
        <div className="grow">
          <p className="m-0 font-semibold">{tx.action}: успешно</p>
          <p className="m-0 text-sm break-all">
            {tx.block !== undefined && <>Блок #{tx.block.toString()} · </>}
            Транзакция{" "}
            <Link href={`/blockexplorer/transaction/${tx.hash}`} className="link">
              {tx.hash.slice(0, 10)}…{tx.hash.slice(-6)}
            </Link>
          </p>
        </div>
        <button className="btn btn-sm btn-ghost" onClick={onClose}>
          ✕
        </button>
      </div>
    );
  }

  return (
    <div className="alert alert-error flex">
      <div className="grow">
        <p className="m-0 font-semibold">{tx.action}: ошибка</p>
        <p className="m-0 text-sm break-words">{tx.message}</p>
      </div>
      <button className="btn btn-sm btn-ghost" onClick={onClose}>
        ✕
      </button>
    </div>
  );
};

export default Home;

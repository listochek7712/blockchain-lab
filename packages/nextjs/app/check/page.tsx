"use client";

import { useState } from "react";
import { AddressInput } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { isAddress } from "viem";
import { TaskList, formatTime } from "~~/components/todo/TaskList";
import { useScaffoldEventHistory, useScaffoldReadContract } from "~~/hooks/scaffold-eth";

// Страница чтения: любой может проверить задачи пользователя по его адресу (например, преподаватель)
const CheckPage: NextPage = () => {
  const [input, setInput] = useState("");
  const user = isAddress(input) ? input : undefined;

  const { data: tasks } = useScaffoldReadContract({
    contractName: "TodoList",
    functionName: "getTasks",
    args: [user],
    watch: true,
  });
  const { data: stats } = useScaffoldReadContract({
    contractName: "TodoList",
    functionName: "getStats",
    args: [user],
    watch: true,
  });

  // Журнал событий TaskCompleted только для этого адреса (owner — indexed-поле события)
  const { data: events, isLoading: eventsLoading } = useScaffoldEventHistory({
    contractName: "TodoList",
    eventName: "TaskCompleted",
    filters: { owner: user },
    watch: true,
    enabled: !!user,
  });

  return (
    <div className="flex flex-col items-center grow py-10 px-4">
      <div className="w-full max-w-3xl flex flex-col gap-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-2">Проверка выполнения</h1>
          <p className="m-0 opacity-70">
            Введите адрес пользователя — список его задач читается прямо из блокчейна, без транзакций и газа
          </p>
        </div>

        <div className="card bg-base-100 shadow-md">
          <div className="card-body gap-3">
            <AddressInput value={input} onChange={setInput} placeholder="Адрес пользователя 0x..." />
            {input && !user && <p className="m-0 text-error text-sm">Некорректный адрес</p>}
          </div>
        </div>

        {user && (
          <>
            <div className="card bg-base-100 shadow-md">
              <div className="card-body gap-4">
                <h2 className="card-title">
                  Задачи пользователя
                  {stats && (
                    <span className="badge badge-success badge-lg">
                      {stats[1].toString()} из {stats[0].toString()} выполнено
                    </span>
                  )}
                </h2>
                <TaskList tasks={[...(tasks ?? [])].reverse()} emptyText="У этого адреса нет задач" />
              </div>
            </div>

            <div className="card bg-base-100 shadow-md">
              <div className="card-body gap-3">
                <h2 className="card-title">Журнал выполнения (события TaskCompleted)</h2>
                {eventsLoading && <p className="m-0 opacity-60">Загрузка событий...</p>}
                {!eventsLoading && (!events || events.length === 0) && (
                  <p className="m-0 opacity-60">Событий пока нет</p>
                )}
                {events?.map(ev => (
                  <div
                    key={`${ev.transactionHash}-${ev.logIndex}`}
                    className="flex flex-wrap justify-between gap-2 border-b border-base-300 pb-2 text-sm"
                  >
                    <span>
                      Задача <b>#{ev.args.id?.toString()}</b> выполнена{" "}
                      {ev.args.completedAt !== undefined && formatTime(ev.args.completedAt)}
                    </span>
                    <span className="opacity-60">
                      блок #{ev.blockNumber?.toString()} · tx {ev.transactionHash?.slice(0, 10)}…
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CheckPage;

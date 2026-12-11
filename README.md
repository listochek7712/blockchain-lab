# TODO-лист в блокчейне

Децентрализованное приложение (DApp) на [Scaffold-ETH 2](https://scaffoldeth.io): личный список задач, где каждая задача и отметка о её выполнении записываются в смарт-контракт. Время добавления и выполнения берётся из блока, поэтому его нельзя изменить задним числом, а любой человек может проверить выполнение задач по адресу пользователя.

Итоговый проект по дисциплине «Основы технологии блокчейн» (УрФУ).
Автор: Утлик Кирилл, группа РИ-430933.

![Список задач](docs/screenshots/tasks.png)

## Возможности

- Подключение кошелька MetaMask (сеть Hardhat) и подпись каждой транзакции.
- Добавление задачи с проверкой длины текста (не больше 200 байт).
- Отметка задачи как выполненной. Отметить можно только свою задачу и только один раз.
- Статистика: всего / выполнено / осталось и полоса прогресса.
- Фильтры списка: «Все», «Активные», «Выполненные».
- Статус каждой транзакции: выполняется (ожидание подтверждения в MetaMask), успешно (номер блока и ссылка на транзакцию), ошибка (текст ошибки).
- Страница «Проверка»: задачи любого адреса только для чтения и журнал событий `TaskCompleted`.
- Тёплая светлая и тёмная темы оформления.

## Смарт-контракт `TodoList`

Файл: `packages/hardhat/contracts/TodoList.sol`

| Функция / событие | Тип | Что делает |
| --- | --- | --- |
| `addTask(string text) returns (uint256 id)` | запись | добавляет задачу в список отправителя |
| `completeTask(uint256 id)` | запись | отмечает задачу отправителя выполненной и сохраняет время |
| `getTasks(address user)` | чтение | возвращает все задачи пользователя |
| `getStats(address user)` | чтение | возвращает число всех и выполненных задач |
| `TaskAdded(owner, id, text)` | событие | задача добавлена |
| `TaskCompleted(owner, id, completedAt)` | событие | задача выполнена |

Проверки (`require`):

- `"Empty task"`: текст не может быть пустым;
- `"Task too long"`: не длиннее `MAX_TEXT_BYTES = 200` байт (русская буква занимает 2 байта);
- `"Task not found"`: задача ищется только в списке `msg.sender`, поэтому чужую задачу отметить нельзя;
- `"Already completed"`: повторно отметить задачу нельзя.

## Стек

Solidity 0.8 · Hardhat 3 + hardhat-deploy 2 (rocketh) · Mocha/Chai · Next.js · wagmi/viem · RainbowKit · DaisyUI · MetaMask

## Запуск

Нужны Node.js 22.13 или новее, Yarn и MetaMask.

```bash
yarn install
yarn chain      # локальная сеть Hardhat (http://127.0.0.1:8545, chain id 31337)
yarn deploy     # развернуть TodoList
yarn start
```

Тесты контракта (8 тестов и таблица расхода газа):

```bash
yarn test
```

В MetaMask добавьте сеть Hardhat (RPC `http://127.0.0.1:8545`, Chain ID `31337`) и импортируйте тестовый аккаунт Hardhat Account #0. Его ключ выводит `yarn chain`. Ключи тестовых аккаунтов публичные, используйте их только в локальной сети.

Если вы перезапустили `yarn chain`:

- выполните `yarn deploy --reset`, иначе контракт не будет развёрнут заново и сайт покажет ошибку `Cannot decode zero data ("0x")`;
- в MetaMask сбросьте данные: Настройки → Инструменты разработчика → «Удалите данные активности и одноразовый код». Иначе будет ошибка `Nonce too high`.

## Структура

```
packages/hardhat/contracts/TodoList.sol          смарт-контракт
packages/hardhat/deploy/00_deploy_todo_list.ts   скрипт деплоя
packages/hardhat/test/TodoList.ts                unit-тесты
packages/nextjs/app/page.tsx                     страница «Мои задачи»
packages/nextjs/app/check/page.tsx               страница «Проверка»
packages/nextjs/components/todo/TaskList.tsx     список задач
packages/nextjs/styles/globals.css               тёплая тема оформления
```

## Скриншоты

| Подтверждение в MetaMask | Задача выполнена |
| --- | --- |
| ![MetaMask](docs/screenshots/metamask.png) | ![Выполнено](docs/screenshots/completed.png) |
| **Отказ в MetaMask: статус «ошибка»** | **Страница «Проверка»** |
| ![Ошибка](docs/screenshots/rejected.png) | ![Проверка](docs/screenshots/check.png) |

Тесты контракта:

![Тесты](docs/screenshots/tests.png)

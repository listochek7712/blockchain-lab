// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title TodoList -- личный список задач в блокчейне
/// @notice У каждого адреса свой список. Изменять его может только владелец (msg.sender),
///         а читать -- любой, например преподаватель, который проверяет выполнение.
contract TodoList {
    struct Task {
        uint256 id; // номер задачи в списке владельца (0, 1, 2, ...)
        string text; // текст задачи
        bool done; // выполнена или нет
        uint64 createdAt; // время добавления (время блока)
        uint64 completedAt; // время выполнения (0, пока не выполнена)
    }

    /// @notice Максимальная длина текста в байтах (русская буква занимает 2 байта)
    uint256 public constant MAX_TEXT_BYTES = 200;

    mapping(address => Task[]) private tasks; // списки задач по адресам
    mapping(address => uint256) private completedCount; // сколько задач выполнено

    event TaskAdded(address indexed owner, uint256 indexed id, string text);
    event TaskCompleted(address indexed owner, uint256 indexed id, uint64 completedAt);

    /// @notice Добавить задачу в свой список (write)
    function addTask(string calldata text) external returns (uint256 id) {
        uint256 len = bytes(text).length;
        require(len > 0, "Empty task");
        require(len <= MAX_TEXT_BYTES, "Task too long");

        id = tasks[msg.sender].length;
        tasks[msg.sender].push(Task(id, text, false, uint64(block.timestamp), 0));
        emit TaskAdded(msg.sender, id, text);
    }

    /// @notice Отметить свою задачу как выполненную (write)
    /// @dev Задача ищется только в списке msg.sender, поэтому чужую задачу отметить нельзя
    function completeTask(uint256 id) external {
        require(id < tasks[msg.sender].length, "Task not found");
        Task storage task = tasks[msg.sender][id];
        require(!task.done, "Already completed");

        task.done = true;
        task.completedAt = uint64(block.timestamp);
        completedCount[msg.sender] += 1;
        emit TaskCompleted(msg.sender, id, task.completedAt);
    }

    /// @notice Все задачи пользователя (read)
    function getTasks(address user) external view returns (Task[] memory) {
        return tasks[user];
    }

    /// @notice Статистика пользователя: всего задач и сколько выполнено (read)
    function getStats(address user) external view returns (uint256 total, uint256 completed) {
        return (tasks[user].length, completedCount[user]);
    }
}

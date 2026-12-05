import { expect } from "chai";
import { network } from "hardhat";
import type { Abi_TodoList } from "../generated/abis/TodoList.js";
import { loadAndExecuteDeploymentsFromFiles } from "../rocketh/environment.js";

const { provider, networkHelpers, ethers } = await network.create();

// Фикстура: разворачиваем контракт один раз, перед каждым тестом состояние откатывается
async function deployFixture() {
  const env = await loadAndExecuteDeploymentsFromFiles({ provider });
  const { address, abi } = env.get<Abi_TodoList>("TodoList");
  const todoList = await ethers.getContractAt(abi, address);
  const [owner, otherUser] = await ethers.getSigners();
  // тот же контракт, но транзакции отправляет другой пользователь
  const todoListAsOther = await ethers.getContractAt(abi, address, otherUser);
  return { todoList, todoListAsOther, owner, otherUser };
}

describe("TodoList", function () {
  describe("addTask (write)", function () {
    it("сохраняет задачу в списке пользователя", async function () {
      const { todoList, owner } = await networkHelpers.loadFixture(deployFixture);

      await todoList.addTask("Сдать итоговый проект");

      const tasks = await todoList.getTasks(owner.address);
      expect(tasks.length).to.equal(1);
      expect(tasks[0].id).to.equal(0n);
      expect(tasks[0].text).to.equal("Сдать итоговый проект");
      expect(tasks[0].done).to.equal(false);
      expect(tasks[0].createdAt).to.equal(BigInt(await networkHelpers.time.latest()));
      expect(tasks[0].completedAt).to.equal(0n);
    });

    it("генерирует событие TaskAdded", async function () {
      const { todoList, owner } = await networkHelpers.loadFixture(deployFixture);

      await expect(todoList.addTask("Написать тесты"))
        .to.emit(todoList, "TaskAdded")
        .withArgs(owner.address, 0n, "Написать тесты");
    });

    it("отклоняет пустую задачу (require)", async function () {
      const { todoList } = await networkHelpers.loadFixture(deployFixture);

      await expect(todoList.addTask("")).to.be.revertedWith("Empty task");
    });

    it("отклоняет слишком длинную задачу (require)", async function () {
      const { todoList } = await networkHelpers.loadFixture(deployFixture);

      await expect(todoList.addTask("a".repeat(201))).to.be.revertedWith("Task too long");
    });
  });

  describe("completeTask (write)", function () {
    it("отмечает задачу выполненной и генерирует TaskCompleted", async function () {
      const { todoList, owner } = await networkHelpers.loadFixture(deployFixture);
      await todoList.addTask("Сделать фронтенд");

      const tx = await todoList.completeTask(0);
      const completedAt = BigInt(await networkHelpers.time.latest()); // время блока с транзакцией

      await expect(tx).to.emit(todoList, "TaskCompleted").withArgs(owner.address, 0n, completedAt);

      const tasks = await todoList.getTasks(owner.address);
      expect(tasks[0].done).to.equal(true);
      expect(tasks[0].completedAt).to.equal(completedAt);
    });

    it("не даёт отметить задачу дважды (require)", async function () {
      const { todoList } = await networkHelpers.loadFixture(deployFixture);
      await todoList.addTask("Задача");
      await todoList.completeTask(0);

      await expect(todoList.completeTask(0)).to.be.revertedWith("Already completed");
    });

    it("не даёт отметить чужую задачу (require + msg.sender)", async function () {
      const { todoList, todoListAsOther, owner } = await networkHelpers.loadFixture(deployFixture);
      await todoList.addTask("Задача владельца");

      // у otherUser нет задачи с номером 0, поэтому вызов откатывается
      await expect(todoListAsOther.completeTask(0)).to.be.revertedWith("Task not found");

      const tasks = await todoList.getTasks(owner.address);
      expect(tasks[0].done).to.equal(false);
    });
  });

  describe("getStats (read)", function () {
    it("считает все и выполненные задачи", async function () {
      const { todoList, owner, otherUser } = await networkHelpers.loadFixture(deployFixture);
      await todoList.addTask("Первая");
      await todoList.addTask("Вторая");
      await todoList.addTask("Третья");
      await todoList.completeTask(1);

      const [total, completed] = await todoList.getStats(owner.address);
      expect(total).to.equal(3n);
      expect(completed).to.equal(1n);

      // списки разных пользователей не пересекаются
      const [otherTotal] = await todoList.getStats(otherUser.address);
      expect(otherTotal).to.equal(0n);
    });
  });
});

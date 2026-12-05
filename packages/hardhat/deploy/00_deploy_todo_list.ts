import { deployScript, artifacts } from "../rocketh/deploy.js";

/**
 * Деплой контракта TodoList (без аргументов конструктора)
 */
export default deployScript(
  async env => {
    const { deployer } = env.namedAccounts;

    const todoList = await env.deploy("TodoList", {
      account: deployer,
      artifact: artifacts.TodoList,
      args: [],
    });

    console.log("📝 TodoList deployed at:", todoList.address);
  },
  {
    tags: ["TodoList"],
  },
);

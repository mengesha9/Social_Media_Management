import chalk from "chalk";

export class AgentLogger {
  constructor(agentName) {
    this.agentName = agentName;
    this.startTime = null;
  }

  start(message) {
    this.startTime = Date.now();
    console.log(chalk.cyan(`[${this.agentName}] 🚀 Starting: ${message}`));
  }

  info(message) {
    console.log(chalk.blue(`[${this.agentName}] ℹ️  ${message}`));
  }

  success(message) {
    const duration = this.startTime
      ? ` (${Date.now() - this.startTime}ms)`
      : "";
    console.log(chalk.green(`[${this.agentName}] ✅ ${message}${duration}`));
    this.startTime = null;
  }

  warn(message) {
    console.log(chalk.yellow(`[${this.agentName}] ⚠️  ${message}`));
  }

  error(message, error) {
    console.error(chalk.red(`[${this.agentName}] ❌ ${message}`));
    if (error) {
      console.error(chalk.red(`   ${error.message}`));
      if (error.stack) {
        console.error(chalk.gray(error.stack.split("\n").slice(1).join("\n")));
      }
    }
  }

  attempt(attemptNumber, maxRetries) {
    console.log(
      chalk.blue(
        `[${this.agentName}] 🔄 Attempt ${attemptNumber} of ${maxRetries}`
      )
    );
  }

  retrying(error, nextAttemptDelay) {
    console.log(
      chalk.yellow(
        `[${this.agentName}] 🔄 Retrying after error: ${error.message}`
      )
    );
    console.log(
      chalk.yellow(
        `[${this.agentName}] ⏳ Waiting ${nextAttemptDelay}ms before next attempt`
      )
    );
  }
}

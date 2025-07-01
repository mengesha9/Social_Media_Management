#!/usr/bin/env node
import HubSpotTaskService from "./hubspot/hubspot-task-service";
import TaskCheckService from "./task-check-service";

async function testOverdueTasks() {
  console.log("🧪 Testing Overdue Task Detection...\n");

  const taskService = new HubSpotTaskService();
  const taskCheckService = new TaskCheckService();

  try {
    // Test 1: Get all due tasks
    console.log("📋 Step 1: Getting all due tasks...");
    const allDueTasks = await taskService.getAllDueTasks();
    console.log(`Found ${allDueTasks.length} total due/overdue tasks\n`);

    // Test 2: Get only overdue tasks
    console.log("🚨 Step 2: Getting overdue tasks specifically...");
    const overdueTasks = await taskService.getOverdueTasks();
    console.log(`Found ${overdueTasks.length} overdue tasks\n`);

    // Test 3: Get overdue tasks not yet notified
    console.log("📬 Step 3: Getting overdue tasks not yet notified...");
    const overdueNotNotified =
      await taskService.getOverdueTasksNotYetNotified();
    console.log(
      `Found ${overdueNotNotified.length} overdue tasks needing notifications\n`
    );

    // Test 4: Show details of overdue tasks
    if (overdueTasks.length > 0) {
      console.log("📊 Step 4: Overdue task details:");
      const now = Date.now();

      overdueTasks.forEach((task, index) => {
        const hoursOverdue = Math.floor(
          (now - task.reminderTimestamp) / (1000 * 60 * 60)
        );
        const daysOverdue = Math.floor(hoursOverdue / 24);

        console.log(`${index + 1}. Task: ${task.title}`);
        console.log(
          `   Due: ${new Date(task.reminderTimestamp).toLocaleString()}`
        );
        console.log(
          `   Overdue: ${daysOverdue} days, ${hoursOverdue % 24} hours`
        );
        console.log(`   Priority: ${task.priority}`);
        console.log(`   Contacts: ${task.contactEmails.join(", ") || "None"}`);
        console.log("");
      });
    } else {
      console.log("✅ No overdue tasks found!");
    }

    // Test 5: Check if notifications would be sent (dry run)
    console.log("🔔 Step 5: Testing notification system (dry run)...");
    const checkResult = await taskCheckService.checkDueTasksAndNotify();

    console.log("📊 Notification Test Results:");
    console.log(`   Total tasks processed: ${checkResult.totalTasks}`);
    console.log(
      `   Successful notifications: ${checkResult.successfulNotifications}`
    );
    console.log(`   Failed notifications: ${checkResult.failedNotifications}`);
    console.log(`   Skipped tasks: ${checkResult.skippedTasks}`);

    if (checkResult.errors && checkResult.errors.length > 0) {
      console.log("❌ Errors:");
      checkResult.errors.forEach((error) => console.log(`   - ${error}`));
    }
  } catch (error) {
    console.error("❌ Test failed:", error);
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  testOverdueTasks()
    .then(() => {
      console.log("\n✅ Test completed!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("\n❌ Test failed:", error);
      process.exit(1);
    });
}

export { testOverdueTasks };

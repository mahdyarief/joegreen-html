#!/usr/bin/env node

/**
 * Bootstrap app data after DB migrate/seed:
 * - Sync permissions from registry
 * - Seed delivery settings
 * - Create default admin user
 */

async function main() {
  const { dbHelper } = require("../../dist/helpers/DbHelper");
  const RedisManager = require("../../dist/helpers/redis/RedisManager").default;
  const { syncPermissionsUseCase } = require("../../dist/usecases/permission/SyncPermissionsUseCase");
  const { seedDeliverySettingsUseCase } = require("../../dist/usecases/systemSetting/SeedDeliverySettingsUseCase");
  const { createAccountUseCase } = require("../../dist/usecases/account/CreateAccountUseCase");

  const connAndModels = dbHelper.connectAndGetModels();
  global.DB_PRIMARY = connAndModels;

  try {
    const syncResult = await syncPermissionsUseCase.execute({});
    console.log("[bootstrap] sync permissions:", syncResult);

    const seedResult = await seedDeliverySettingsUseCase.execute();
    console.log("[bootstrap] seed delivery settings:", seedResult);

    const adminPayload = {
      email: "admin@gmail.com",
      password: "Password1!",
      confirmPassword: "Password1!",
      fullName: "Admin User",
      RoleId: "019bc01c-0bcc-744f-83e0-5643f68d4380",
      status: "ACTIVE",
    };

    const adminResult = await createAccountUseCase.execute(adminPayload);
    console.log("[bootstrap] create admin:", adminResult);
  } finally {
    // Defensive cleanup in case any module initialized Redis.
    await RedisManager.quit();
    await DB_PRIMARY.sequelize.close();
  }
}

main().catch((err) => {
  console.error("[bootstrap] failed:", err);
  process.exit(1);
});

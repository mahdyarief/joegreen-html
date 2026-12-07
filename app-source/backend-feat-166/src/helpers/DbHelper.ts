import { Sequelize, Dialect } from "sequelize"
import config from "../config/AllConfig"
import logger from "../telemetry/logger"
import AllModel from "../models/AllModel"

export class DbHelper {

  connectAndGetModels() {
    const {
      DB_NAME,
      DB_USERNAME,
      DB_PASSWORD,
      DB_DIALECT,
      DB_HOST,
      DB_PORT,
      DB_TIMEZONE,
      DB_POOL_MAX,
      DB_POOL_MIN,
      DB_POOL_ACQUIRE,
      DB_POOL_IDLE,
      DB_LOGGING,
      DB_SLOW_QUERY_LOGGING,
      DB_SLOW_QUERY_THRESHOLD,
    } = config.env

    const sequelize = new Sequelize(
      DB_NAME,
      DB_USERNAME,
      DB_PASSWORD, {
      dialect: DB_DIALECT as Dialect,
      host: DB_HOST,
      port: DB_PORT,
      // Store and read timestamps in UTC (or configured DB_TIMEZONE)
      timezone: DB_TIMEZONE,
      dialectOptions: config.env.DB_SOCKET_PATH ? {
        socketPath: config.env.DB_SOCKET_PATH
      } : undefined,
      logging: (sql, timing) => {
        if (!DB_LOGGING) return false
        if (!!DB_SLOW_QUERY_LOGGING) {
          if (timing && timing > DB_SLOW_QUERY_THRESHOLD) {

            logger.warn(`Slow Query (${timing}ms): ${sql}`, {
              context: 'Database.Query.Slow',
              duration: timing
            })
          }
        } else {
          logger.debug(sql, { context: 'Database.Query' })
        }
      },
      benchmark: DB_SLOW_QUERY_LOGGING, // Enable timing for slow query detection
      pool: {
        max: DB_POOL_MAX,
        min: DB_POOL_MIN,
        acquire: DB_POOL_ACQUIRE,
        idle: DB_POOL_IDLE,
      }
    })

    const allModel = new AllModel()
    const models = allModel.load(sequelize)

    return {
      sequelize,
      ...models,
    }
  }

}

export const dbHelper = new DbHelper()


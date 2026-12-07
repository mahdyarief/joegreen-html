/* eslint-disable security/detect-object-injection */
import { Queue } from 'bullmq'

import QueueManager from './QueueManager'
import bullMQSettings from '../config/BullMQConfig'

const queueNames = Object.keys(bullMQSettings) as Array<
  keyof typeof bullMQSettings
>

const queues = queueNames.reduce(
  (acc, queueName) => {
    acc[queueName] = QueueManager.getQueue(queueName)
    return acc
  },
  {} as Record<keyof typeof bullMQSettings, Queue>
)

export default queues

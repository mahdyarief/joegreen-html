import { Request, Response } from 'express'
import config from '../../config/AllConfig'
import ApiController from '../../core/ApiController'

export default class SystemController extends ApiController {

  handleStatus(req: Request, res: Response) {
    /* #swagger.tags = ['System'] */

    for (const key of Object.keys(config.env)) {
      // @ts-ignore
      this.warning(`${key}: ${config.env[key]}`)
    }
    
    res.json({
      data: {
        const: config.const,
        env: config.env,
      },
    })
  }

}
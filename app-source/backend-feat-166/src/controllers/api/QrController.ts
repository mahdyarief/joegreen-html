/**
 * QrController - Handles QR scan endpoints
 */
import { Request, Response, NextFunction } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { scanQrBundleUseCase, scanQrOrderUseCase, generateQrSvgUseCase } from '../../usecases/qr'

const queryCode = (value: unknown): string | undefined =>
    typeof value === 'string' ? value : undefined

export class QrController {
    /**
     * GET /qr/bundle/:code
     * Scan QR bundle - get bundle details by bundleCode
     */
    async scanBundle(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['Qr']
          #swagger.summary = 'Scan QR bundle'
          #swagger.description = 'Retrieves QR bundle details by bundleCode, including batch, item, and product master data.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['code'] = {
              in: 'path',
              required: true,
              type: 'string',
              description: 'QR bundle code',
              example: 'BATCH-26010001-B0001'
          }

          #swagger.responses[200] = {
              description: 'QR bundle retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      id: { type: "string", format: "uuid", description: "QR Bundle ID", example: "01947b99-aaa2-7890-a1b2-c3d4e5f67890" },
                                      bundleCode: { type: "string", description: "Bundle code", example: "BATCH-26010001-B0001" },
                                      QrBatchId: { type: "string", format: "uuid", description: "QR Batch ID", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                      piecesCount: { type: "integer", description: "Pieces in this bundle", example: 10 },
                                      status: { type: "string", enum: ["QR_GENERATED", "IN_STOCK", "STOCK_OUT", "INVALID"], description: "Bundle status", example: "IN_STOCK" },
                                      Batch: {
                                          type: "object",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Batch ID", example: "01947b99-aaa1-7890-a1b2-c3d4e5f67890" },
                                              batchCode: { type: "string", description: "Batch code", example: "BATCH-26010001" },
                                              totalBundles: { type: "integer", description: "Total bundles in batch", example: 5 },
                                              totalPieces: { type: "integer", description: "Total pieces in batch", example: 50 },
                                              ItemId: { type: "string", format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                              ProjectId: { type: "string", format: "uuid", nullable: true, description: "Project ID (optional)", example: "01947b99-5555-7890-a1b2-c3d4e5f67890" },
                                              BcReleasedProdOrderLineId: { type: "string", format: "uuid", nullable: true, description: "Local BC Released Production Order Line ID mapped to this QR Batch", example: "01947b99-aa01-7890-a1b2-c3d4e5f67890" },
                                              bcProdOrderNo: { type: "string", nullable: true, description: "BC Released Production Order No. snapshot", example: "RPO-JGP26-00001" },
                                              bcProdOrderLineNo: { type: "integer", nullable: true, description: "BC Production Order Line No. snapshot", example: 10000 },
                                              bcItemNo: { type: "string", nullable: true, description: "BC Item No. snapshot", example: "PS10064076003000W30" },
                                              bcItemDescription: { type: "string", nullable: true, description: "BC Item or production line description snapshot", example: "Wall Panel 100mm" },
                                              bcUom: { type: "string", nullable: true, description: "BC primary unit of measure snapshot", example: "M2" },
                                              bcUom2nd: { type: "string", nullable: true, description: "BC second unit of measure snapshot", example: "PC" },
                                              bcActualResourceCode: { type: "string", nullable: true, description: "BC Actual Resource code snapshot", example: "RES-001" },
                                              bcActualResourceName: { type: "string", nullable: true, description: "BC Actual Resource name snapshot", example: "Cutting Line A" }
                                          }
                                      },
                                      Item: {
                                          type: "object",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Item ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                              itemCode: { type: "string", description: "Item code", example: "PS10064076003000W30" },
                                              lengthMm: { type: "integer", nullable: true, description: "Item length in mm (PANEL only)", example: 3000 }
                                          }
                                      },
                                      ProductMaster: {
                                          type: "object",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Product Master ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                              category: { type: "string", enum: ["PANEL", "ACCESSORY"], description: "Product category", example: "PANEL" },
                                              code: { type: "string", description: "Product code", example: "PX1006407600XXXXW30" },
                                              name: { type: "string", description: "Product name", example: "Panel PX 100mm" },
                                              displaySpecification: { type: "string", nullable: true, description: "Display specification", example: "100 x 64 x 7 x 600 mm (W30)" },
                                              unitOfMeasure: { type: "string", nullable: true, description: "Unit of measure", example: "PC" },
                                              unitWeightKg: { type: "number", nullable: true, description: "Unit weight in kg (ACCESSORY only)", example: 0.5 },
                                              lengthStepMm: { type: "integer", nullable: true, description: "Allowed panel length increment in mm (PANEL only)", example: 100 },
                                              minLengthMm: { type: "integer", nullable: true, description: "Minimum allowed panel length in mm (PANEL only)", example: 1000 },
                                              maxLengthMm: { type: "integer", nullable: true, description: "Maximum allowed panel length in mm (PANEL only)", example: 6000 }
                                          }
                                      }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await scanQrBundleUseCase.execute({ code: req.params.code })
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /**
     * GET /qr/order?code=...
     * GET /qr/order/:code
     * Scan order - get order details by orderCode
     */
    async scanOrder(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['Qr']
          #swagger.summary = 'Scan order'
          #swagger.description = 'Retrieves order details by orderCode, including project, customer, and order items. Prefer the query parameter because PL-173 order codes contain slash characters.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['code'] = {
              in: 'query',
              required: true,
              type: 'string',
              description: 'Order code',
              example: 'CODEZERO/2026/05/000001'
          }

          #swagger.responses[200] = {
              description: 'Order retrieved successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Response message", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      id: { type: "integer", description: "Order ID (auto-increment)", example: 123 },
                                      orderCode: { type: "string", description: "Order code", example: "CODEZERO/2026/05/000001" },
                                      ProjectId: { type: "string", format: "uuid", description: "Project ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                      TruckId: { type: "string", format: "uuid", description: "Truck ID", example: "01947b99-2222-7890-a1b2-c3d4e5f67890" },
                                      CreatedByAccountId: { type: "string", format: "uuid", description: "Creator account ID", example: "01947b99-3333-7890-a1b2-c3d4e5f67890" },
                                      status: {
                                          type: "string",
                                          enum: [
                                              "order_created",
                                              "order_rejected_by_customer",
                                              "order_sent",
                                              "order_rejected_by_admin",
                                              "order_confirmed",
                                              "on_delivery",
                                              "delivered"
                                          ],
                                          description: "Order status",
                                          example: "order_created"
                                      },
                                      deliveryStartDate: { type: "string", format: "date", description: "Delivery start date", example: "2026-01-20" },
                                      deliveryEndDate: { type: "string", format: "date", description: "Delivery end date", example: "2026-01-22" },
                                      customerPoNumber: { type: "string", nullable: true, description: "Customer PO number (optional)", example: "PO-123" },
                                      Project: {
                                          type: "object",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Project ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                              code: { type: "string", description: "Project code", example: "CODEZERO" },
                                              name: { type: "string", description: "Project name", example: "Project A" },
                                              CustomerId: { type: "string", format: "uuid", description: "Customer ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" }
                                          }
                                      },
                                      Customer: {
                                          type: "object",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Customer ID", example: "01947b99-4444-7890-a1b2-c3d4e5f67890" },
                                              registrationNumber: { type: "string", description: "Customer No. / system customer identity", example: "CUST-0001" },
                                              company: { type: "string", description: "Customer company name", example: "PT Example" },
                                              name: { type: "string", description: "Customer contact name", example: "John Doe" }
                                          }
                                      },
                                      Items: {
                                          type: "array",
                                          description: "Order items",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: { type: "string", format: "uuid", description: "Order item ID", example: "01947b99-5555-7890-a1b2-c3d4e5f67890" },
                                                  ItemId: { type: "string", format: "uuid", nullable: true, description: "Linked Item ID (optional)", example: "01947b99-6666-7890-a1b2-c3d4e5f67890" },
                                                  ItemCode: { type: "string", nullable: true, description: "Linked Item code (optional)", example: "PS10064076003000W30" },
                                                  quantity: { type: "integer", description: "Ordered quantity", example: 5 },
                                                  ProductMasterId: { type: "string", format: "uuid", description: "Product Master ID", example: "01947b99-7777-7890-a1b2-c3d4e5f67890" },
                                                  snapProductName: { type: "string", description: "Snapshot product name", example: "Panel PX 100mm" },
                                                  snapDisplaySpecification: { type: "string", nullable: true, description: "Snapshot display specification", example: "100 x 64 x 7 x 600 mm (W30)" },
                                                  qtyOut: { type: "integer", description: "Quantity already moved out", example: 0 },
                                                  status: { type: "string", enum: ["PENDING", "FULFILLED"], description: "Item fulfillment status", example: "PENDING" }
                                              }
                                          }
                                      }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const data = await scanQrOrderUseCase.execute({
            code: queryCode(req.query.code) || req.params.code,
        })
        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data,
        })
    }

    /**
     * GET /qr-image/:type.svg?code=...
     * Generate QR SVG (on-the-fly)
     */
    async generateSvgFromQuery(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['Qr']
          #swagger.summary = 'Generate QR SVG from query'
          #swagger.description = 'Generates QR SVG image. Prefer this query-param endpoint when code values contain slash characters.'

          #swagger.parameters['type'] = {
              in: 'path',
              required: true,
              type: 'string',
              enum: ['bundle', 'order'],
              description: 'QR type',
              example: 'order'
          }

          #swagger.parameters['code'] = {
              in: 'query',
              required: true,
              type: 'string',
              description: 'QR code (bundleCode or orderCode)',
              example: 'CODEZERO/2026/05/000001'
          }

          #swagger.produces = ['image/svg+xml']
          #swagger.responses[200] = { description: 'SVG image' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const svg = await generateQrSvgUseCase.execute({
            type: req.params.type,
            code: queryCode(req.query.code),
        })
        res
            .set('Content-Type', 'image/svg+xml')
            .set('Cache-Control', 'public, max-age=3600')
            .send(svg)
    }

    /**
     * GET /qr-image/:type/:code.svg
     * Generate QR SVG (on-the-fly)
     */
    async generateSvg(req: Request, res: Response, next: NextFunction) {
        /*
          #swagger.tags = ['Qr']
          #swagger.summary = 'Generate QR SVG'
          #swagger.description = 'Generates QR SVG image on the fly based on type and code.'

          #swagger.parameters['type'] = {
              in: 'path',
              required: true,
              type: 'string',
              enum: ['bundle', 'order'],
              description: 'QR type',
              example: 'bundle'
          }
          #swagger.parameters['code'] = {
              in: 'path',
              required: true,
              type: 'string',
              description: 'QR code (bundleCode or orderCode)',
              example: 'BATCH-26010001-B0001'
          }

          #swagger.produces = ['image/svg+xml']
          #swagger.responses[200] = { description: 'SVG image' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const svg = await generateQrSvgUseCase.execute({
            type: req.params.type,
            code: queryCode(req.query.code) || req.params.code,
        })
        res
            .set('Content-Type', 'image/svg+xml')
            .set('Cache-Control', 'public, max-age=3600')
            .send(svg)
    }
}

export const qrController = new QrController()

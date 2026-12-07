/**
 * ProductMasterController - REST API Controller for Product Master
 */
import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import {
    bulkRestoreProductMasterUseCase,
    bulkSoftDeleteProductMasterUseCase,
    createProductMasterUseCase,
    getProductMasterUseCase,
    listProductMastersUseCase,
    restoreProductMasterUseCase,
    softDeleteProductMasterUseCase,
    updateProductMasterUseCase,
} from '../../usecases/productMaster'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'
import config from '../../config/AllConfig'
import { accessDenied } from '../../helpers/ErrorHelper'

const ensureProductMasterAdminCreateEnabled = () => {
    if (!config.env.PRODUCT_MASTER_ADMIN_CREATE_ENABLED) {
        throw accessDenied('ProductMasterAdminCreateDisabled')
    }
}

const ensureProductMasterAdminDeleteEnabled = () => {
    if (!config.env.PRODUCT_MASTER_ADMIN_DELETE_ENABLED) {
        throw accessDenied('ProductMasterAdminDeleteDisabled')
    }
}

export default class ProductMasterController {
    /**
     * GET /product-masters
     * List all product masters with pagination and filters
     */
    async handleReadAll(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'List product masters'
          #swagger.description = 'Get paginated list of product masters with optional filters'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
          #swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
          #swagger.parameters['search'] = {
              in: 'query',
              type: 'string',
              description: 'Search by code, name, or specification'
          }
          #swagger.parameters['category'] = {
              in: 'query',
              type: 'string',
              enum: ['PANEL', 'ACCESSORY'],
              description: 'Filter by category'
          }
          #swagger.parameters['status'] = {
              in: 'query',
              type: 'string',
              enum: ['DRAFT', 'PUBLISHED', 'INACTIVE'],
              description: 'Filter by status'
          }
          #swagger.parameters['deletedScope'] = {
              in: 'query',
              type: 'string',
              enum: ['active', 'deleted', 'all'],
              nullable: true,
              description: 'Deleted data visibility scope. Use active for non-deleted rows only, deleted for only soft-deleted rows, and all for both.',
              example: 'active'
          }

          #swagger.responses[200] = {
              description: 'Success',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      count: { type: "integer", example: 50, description: "Total records" },
                                      records: {
                                          type: "array",
                                          items: {
                                              type: "object",
                                              properties: {
                                                  id: { type: "string", format: "uuid", nullable: false, example: "01947b99-1234-7890-a1b2-c3d4e5f67890", description: "Product Master UUID v7" },
                                                  category: { type: "string", enum: ["PANEL", "ACCESSORY"], nullable: false, example: "PANEL", description: "Product Category" },
                                                  code: { type: "string", example: "PX1006407600XXXXW30", description: "Product Code" },
                                                  name: { type: "string", example: "Panel PX 100mm", description: "Product Name" },
                                                  description: { type: "string", nullable: true, example: "High quality panel", description: "Product Description" },
                                                  displaySpecification: { type: "string", nullable: true, example: "50pc/Kit", description: "Display Spec" },
                                                  dryWeightPerM2: { type: "number", nullable: true, example: 12.5, description: "Dry Weight (Panel only)" },
                                                  unitWeightKg: { type: "number", nullable: true, example: 2.5, description: "Unit Weight (Accessory only)" },
                                                  status: { type: "string", enum: ["DRAFT", "PUBLISHED", "INACTIVE"], nullable: false, example: "PUBLISHED", description: "Status" },
                                                  source: { type: "string", enum: ["BC", "E_ORDERING"], nullable: false, example: "BC", description: "Product data source. BC means linked to Business Central; E_ORDERING means created from E-Ordering/manual/Excel import." },
                                                  isImported: { type: "boolean", nullable: false, example: false, description: "True when the Product Master was created from client Excel import. This is not the BC source marker." },
                                                  ImageUploadId: { type: "string", format: "uuid", nullable: true, description: "Optional product image upload ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                  ImageUpload: {
                                                      type: "object",
                                                      nullable: true,
                                                      description: "Product image upload (public)",
                                                      properties: {
                                                          id: { type: "string", format: "uuid", description: "Upload ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                                          objectKey: { type: "string", description: "Storage object key", example: "permanent/products/image/01947b99-1111-7890-a1b2-c3d4e5f67890.jpg" },
                                                          isPublic: { type: "boolean", description: "Public file flag", example: true },
                                                          originalName: { type: "string", description: "Original file name", example: "product-image.jpg" },
                                                          url: { type: "string", format: "uri", description: "Public URL", example: "https://storage.googleapis.com/joe-green/permanent/products/image/01947b99-1111-7890-a1b2-c3d4e5f67890.jpg" }
                                                      }
                                                  },
                                                  createdAt: { type: "string", format: "date-time", description: "Creation Timestamp" },
                                                  updatedAt: { type: "string", format: "date-time", nullable: true, description: "Last Update Timestamp" },
                                                  deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft-delete timestamp. Null when the product master is still active.", example: null }
                                              }
                                          }
                                      },
                                      page: { type: "integer", example: 1, description: "Current Page" },
                                      pageSize: { type: "integer", example: 10, description: "Items per Page" },
                                      pageNum: { type: "integer", example: 5, description: "Total Pages" }
                                  }
                              }
                          },
                          example: {
                            message: "Data retrieved successfully",
                            data: {
                                count: 2,
                                records: [
                                    {
                                        id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                        category: "PANEL",
                                        code: "PX1006407600XXXXW30",
                                        name: "Panel PX 100mm",
                                        description: "Standard Panel for industrial use",
                                        displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
                                        dryWeightPerM2: 12.5,
                                        unitWeightKg: null,
                                        status: "DRAFT",
                                        source: "BC",
                                        isImported: false,
                                        ImageUploadId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                        ImageUpload: {
                                          id: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                                          objectKey: "permanent/products/image/01947b99-1111-7890-a1b2-c3d4e5f67890.jpg",
                                          isPublic: true,
                                          originalName: "product-image.jpg",
                                          url: "https://storage.googleapis.com/joe-green/permanent/products/image/01947b99-1111-7890-a1b2-c3d4e5f67890.jpg"
                                        },
                                        createdAt: "2026-01-19T02:00:00.000Z",
                                        updatedAt: "2026-01-19T02:00:00.000Z"
                                    },
                                    {
                                        id: "01947b99-9999-8888-b2c3-d4e5f6789012",
                                        category: "ACCESSORY",
                                        code: "20000001",
                                        name: "Fixing Bolt M8",
                                        description: "Stainless steel bolt",
                                        displaySpecification: "100pcs / Box",
                                        dryWeightPerM2: null,
                                        unitWeightKg: 0.5,
                                        status: "PUBLISHED",
                                        source: "E_ORDERING",
                                        isImported: true,
                                        ImageUploadId: null,
                                        ImageUpload: null,
                                        createdAt: "2026-01-15T10:00:00.000Z",
                                        updatedAt: null
                                    }
                                ],
                                page: 1,
                                pageSize: 10,
                                pageNum: 1
                            }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        const result = await listProductMastersUseCase.execute(req.query)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * GET /product-masters/:id
     * Get a single product master by ID
     */
    async handleRead(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Get product master by ID'
          #swagger.description = 'Returns product detail with three required nullable production parameters derived from loaded PANEL attributes and existing configuration. ACCESSORY returns null for all three. Missing mappings remain null, never zero or family fallbacks. No production-parameter persistence or editing, extra query or BC call.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }
          #swagger.parameters['deletedScope'] = {
              in: 'query',
              type: 'string',
              enum: ['active', 'deleted', 'all'],
              nullable: true,
              description: 'Deleted data visibility scope. Use active for non-deleted rows only, deleted for only soft-deleted rows, and all for both.',
              example: 'active'
          }

          #swagger.responses[200] = {
              description: 'Success',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  required: ["concreteDensityKgPerM3", "minPcsPerBundle", "maxPcsPerBundle"],
                                  properties: {
                                      id: { type: "string", format: "uuid", nullable: false, example: "01947b99-1234-7890-a1b2-c3d4e5f67890", description: "Product Master UUID v7" },
                                      category: { type: "string", enum: ["PANEL", "ACCESSORY"], nullable: false, example: "PANEL", description: "Product Category" },
                                      code: { type: "string", example: "PX1006407600XXXXW30", description: "Product Code" },
                                      name: { type: "string", example: "Panel PX 100mm", description: "Product Name" },
                                      description: { type: "string", nullable: true, example: "High quality panel", description: "Product Description" },
                                      
                                      concreteDensityKgPerM3: { type: "number", nullable: true, description: "Configured concrete density in kg/m3 for the exact PANEL type; null for ACCESSORY or unavailable mapping. Missing density makes volume unavailable/incomplete, never zero.", example: 2370 },
                                      minPcsPerBundle: { type: "integer", nullable: true, description: "Thickness-based target minimum PCS; smaller remainder allowed. Same reference below 500 mm. Null for ACCESSORY or missing mapping.", example: 4 },
                                      maxPcsPerBundle: { type: "integer", nullable: true, description: "Thickness-based maximum PCS reference, including planning panels below 500 mm. Existing QR short-panel rules remain unchanged. Null for ACCESSORY or missing mapping.", example: 6 },
                                      panelType: { type: "string", enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], nullable: true, example: "XS", description: "[PANEL Only] Panel Type" },
                                      thicknessMm: { type: "integer", nullable: true, example: 100, description: "[PANEL Only] Thickness (mm)" },
                                      diameterMm: { type: "integer", nullable: true, example: 64, description: "[PANEL Only] Diameter (mm)" },
                                      hollowCount: { type: "integer", nullable: true, example: 7, description: "[PANEL Only] Hollow Count" },
                                      widthMm: { type: "integer", nullable: true, example: 600, description: "[PANEL Only] Width (mm)" },
                                      wireType: { type: "string", enum: ["WIRED", "NON_WIRE", "NON_WIRE_V", "V_SHAPE", "TWELVE", "REAR", "NON_WIRE_V_GROOVE"], nullable: true, example: "WIRED", description: "[PANEL Only] Wire Type" },
                                      wiredCode: { type: "string", enum: ["00", "30", "45", "54", "60"], nullable: true, example: "30", description: "[PANEL Only] Wire Code (00 for non-wire)" },
                                      dryWeightPerM2: { type: "number", nullable: true, example: 12.5, description: "[PANEL Only] Dry Weight (kg/m2)" },
                                      lengthStepMm: { type: "integer", nullable: true, example: 50, description: "[PANEL Only] Length Step (mm)" },
                                      minLengthMm: { type: "integer", nullable: true, example: 500, description: "[PANEL Only] Min Length (mm)" },
                                      maxLengthMm: { type: "integer", nullable: true, example: 3300, description: "[PANEL Only] Max Length (mm)" },
                                      
                                      displaySpecification: { type: "string", nullable: true, example: "50pc/Kit", description: "Display Specification" },
                                      unitOfMeasure: { type: "string", nullable: true, example: "PC", description: "Unit of Measure" },
                                      unitWeightKg: { type: "number", nullable: true, example: 2.5, description: "[ACCESSORY Only] Unit Weight (kg)" },
                                      
                                      status: { type: "string", enum: ["DRAFT", "PUBLISHED", "INACTIVE"], nullable: false, example: "DRAFT", description: "Status" },
                                      everPublished: { type: "boolean", nullable: false, example: false, description: "Has ever been published (locks dimensions)" },
                                      source: { type: "string", enum: ["BC", "E_ORDERING"], nullable: false, example: "BC", description: "Product data source. BC means linked to Business Central; E_ORDERING means created from E-Ordering/manual/Excel import." },
                                      isImported: { type: "boolean", nullable: false, example: false, description: "True when the Product Master was created from client Excel import. This is not the BC source marker." },
                                      notes: { type: "string", nullable: true, example: "Initial draft", description: "Internal Notes" },
                                      ImageUploadId: { type: "string", format: "uuid", nullable: true, description: "Optional product image upload ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                      ImageUpload: {
                                          type: "object",
                                          nullable: true,
                                          description: "Product image upload (public)",
                                          properties: {
                                              id: { type: "string", format: "uuid", description: "Upload ID", example: "01947b99-1111-7890-a1b2-c3d4e5f67890" },
                                              objectKey: { type: "string", description: "Storage object key", example: "permanent/products/image/01947b99-1111-7890-a1b2-c3d4e5f67890.jpg" },
                                              isPublic: { type: "boolean", description: "Public file flag", example: true },
                                              originalName: { type: "string", description: "Original file name", example: "product-image.jpg" },
                                              url: { type: "string", format: "uri", description: "Public URL", example: "https://storage.googleapis.com/joe-green/permanent/products/image/01947b99-1111-7890-a1b2-c3d4e5f67890.jpg" }
                                          }
                                      },
                                      createdAt: { type: "string", format: "date-time", nullable: false, example: "2026-01-19T02:00:00.000Z", description: "Creation Timestamp" },
                                      updatedAt: { type: "string", format: "date-time", nullable: true, example: "2026-01-19T02:30:00.000Z", description: "Last Update Timestamp" },
                                      deletedAt: { type: "string", format: "date-time", nullable: true, description: "Soft-delete timestamp. Null when the product master is still active.", example: null }
                                  }
                              }
                          },
                          examples: {
                              "Panel Example": {
                                  summary: "Panel Response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          id: "01947b99-1234-7890-a1b2-c3d4e5f67890",
                                          category: "PANEL",
                                          code: "PX1006407600XXXXW30",
                                          name: "Panel PX 100mm",
                                          description: "Standard Panel for industrial use",
                                          concreteDensityKgPerM3: 2370,
                                          minPcsPerBundle: 4,
                                          maxPcsPerBundle: 6,
                                          panelType: "XS",
                                          thicknessMm: 100,
                                          diameterMm: 64,
                                          hollowCount: 7,
                                          widthMm: 600,
                                          wireType: "WIRED",
                                          wiredCode: "30",
                                          dryWeightPerM2: 12.5,
                                          lengthStepMm: 50,
                                          minLengthMm: 500,
                                          maxLengthMm: 3300,
                                          displaySpecification: "100 x 64 x 7 x 600 mm (W30)",
                                          unitOfMeasure: "PC",
                                          unitWeightKg: null,
                                          status: "DRAFT",
                                          everPublished: false,
                                          source: "BC",
                                          isImported: false,
                                          notes: "Initial draft",
                                          ImageUploadId: null,
                                          ImageUpload: null,
                                          createdAt: "2026-01-19T02:00:00.000Z",
                                          updatedAt: "2026-01-19T02:00:00.000Z"
                                      }
                                  }
                              },
                              "Accessory Example": {
                                  summary: "Accessory Response",
                                  value: {
                                      message: "Data retrieved successfully",
                                      data: {
                                          id: "01947b99-9999-8888-b2c3-d4e5f6789012",
                                          category: "ACCESSORY",
                                          code: "20000001",
                                          name: "Fixing Bolt M8",
                                          description: "Stainless steel bolt",
                                          concreteDensityKgPerM3: null,
                                          minPcsPerBundle: null,
                                          maxPcsPerBundle: null,
                                          panelType: null,
                                          thicknessMm: null,
                                          diameterMm: null,
                                          hollowCount: null,
                                          widthMm: null,
                                          wireType: null,
                                          wiredCode: null,
                                          dryWeightPerM2: null,
                                          lengthStepMm: null,
                                          minLengthMm: null,
                                          maxLengthMm: null,
                                          displaySpecification: "100pcs / Box",
                                          unitOfMeasure: "BOX",
                                          unitWeightKg: 0.5,
                                          status: "PUBLISHED",
                                          everPublished: true,
                                          source: "E_ORDERING",
                                          isImported: true,
                                          notes: "Standard fixing bolt",
                                          ImageUploadId: null,
                                          ImageUpload: null,
                                          createdAt: "2026-01-15T10:00:00.000Z",
                                          updatedAt: null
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
        const deletedScope = softDeleteQueryHelper.resolveDeletedScope(req.query)
        const result = await getProductMasterUseCase.execute(req.params.id, deletedScope)

        res.json({
            message: langHelper.t('DataRetrievedSuccessfully'),
            data: result,
        })
    }

    /**
     * POST /product-masters
     * Create a new product master
     */
    async handleCreate(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Create product master'
          #swagger.description = 'Create a new PANEL or ACCESSORY product master'
          #swagger.security = [{ bearerAuth: [] }]
          
          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["category", "name", "unitOfMeasure"],
                          properties: {
                              category: { type: "string", enum: ["PANEL", "ACCESSORY"], nullable: false, example: "PANEL", description: "Product category (Immutable)" },
                              name: { type: "string", example: "Panel PX 100mm", description: "Product name (Max 150 chars)" },
                              description: { type: "string", nullable: true, example: "High quality panel", description: "Product description (Max 500 chars)" },
                              unitOfMeasure: { type: "string", example: "PC", description: "Unit of measure (e.g. PC, KIT)" },
                              ImageUploadId: { type: "string", format: "uuid", nullable: true, example: "01947b99-1111-7890-a1b2-c3d4e5f67890", description: "Optional public image upload ID. Omit to create without image." },
                              status: { type: "string", enum: ["DRAFT", "PUBLISHED"], nullable: false, default: "DRAFT", example: "DRAFT", description: "Product status. PUBLISHED locks dimension fields." },
                              notes: { type: "string", nullable: true, example: "Initial draft for PX100", description: "Internal notes (Max 500 chars)" },
                              
                              panelType: { type: "string", enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], nullable: true, example: "XS", description: "[PANEL Only] Panel type prefix" },
                              thicknessMm: { type: "integer", nullable: true, example: 100, description: "[PANEL Only] Thickness in mm (1-999)" },
                              diameterMm: { type: "integer", nullable: true, example: 64, description: "[PANEL Only] Hollow diameter in mm (0-255)" },
                              hollowCount: { type: "integer", nullable: true, example: 7, description: "[PANEL Only] Number of hollows (1-255)" },
                              widthMm: { type: "integer", nullable: true, example: 600, description: "[PANEL Only] Width in mm (1-999)" },
                              wireType: { type: "string", enum: ["WIRED", "NON_WIRE", "NON_WIRE_V", "V_SHAPE", "TWELVE", "REAR", "NON_WIRE_V_GROOVE"], nullable: true, example: "WIRED", description: "[PANEL Only] Wire type" },
                              wiredCode: { type: "string", enum: ["00", "30", "45", "54", "60"], nullable: true, example: "30", description: "[PANEL Only] Wire code (00=None, 30=3.0mm, 45=4.5mm, 54=5.4mm, 60=6.0mm)" },
                              dryWeightPerM2: { type: "number", nullable: true, example: 12.5, description: "[PANEL Only] Dry weight per m2" },
                              lengthStepMm: { type: "integer", nullable: true, example: 50, description: "[PANEL Only] Length step for production (1-65535)" },
                              minLengthMm: { type: "integer", nullable: true, example: 500, description: "[PANEL Only] Min length (1-65535)" },
                              maxLengthMm: { type: "integer", nullable: true, example: 3300, description: "[PANEL Only] Max length (1-65535)" },
                              
                              displaySpecification: { type: "string", nullable: true, example: "100 x 64 x 7 x 600 mm (W30)", description: "Display spec (Max 120 chars)" },
                              unitWeightKg: { type: "number", nullable: true, example: 0.5, description: "[ACCESSORY Only] Weight per unit in Kg" }
                          }
                      },
                      examples: {
                        "Panel Example": {
                          summary: "Create Panel",
                          value: {
                            category: "PANEL",
                            name: "Panel PX 100",
                            description: "Standard Panel for industrial use",
                            unitOfMeasure: "PC",
                            ImageUploadId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                            status: "DRAFT",
                            panelType: "XS",
                            thicknessMm: 100,
                            diameterMm: 64,
                            hollowCount: 7,
                            widthMm: 600,
                            wireType: "WIRED",
                            wiredCode: "30",
                            dryWeightPerM2: 12.5,
                            lengthStepMm: 50,
                            minLengthMm: 500,
                            maxLengthMm: 3300,
                            notes: "Initial draft for PX100"
                          }
                        },
                        "Panel Without Image": {
                          summary: "Create Panel Without Image",
                          value: {
                            category: "PANEL",
                            name: "Panel PX 100",
                            description: "Standard Panel without image",
                            unitOfMeasure: "PC",
                            status: "DRAFT",
                            panelType: "XS",
                            thicknessMm: 100,
                            diameterMm: 64,
                            hollowCount: 7,
                            widthMm: 600,
                            wireType: "NON_WIRE",
                            dryWeightPerM2: 12.5,
                            lengthStepMm: 50,
                            minLengthMm: 500,
                            maxLengthMm: 3300,
                            notes: "Created without image"
                          }
                        },
                        "Accessory Example": {
                          summary: "Create Accessory",
                          value: {
                            category: "ACCESSORY",
                            name: "Fixing Bolt M8",
                            description: "Stainless steel bolt",
                            unitOfMeasure: "BOX",
                            ImageUploadId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                            status: "PUBLISHED",
                            displaySpecification: "100pcs / Box",
                            unitWeightKg: 0.5,
                            notes: "Standard fixing bolt"
                          }
                        },
                        "Accessory Without Image": {
                          summary: "Create Accessory Without Image",
                          value: {
                            category: "ACCESSORY",
                            name: "Fixing Bolt M8",
                            description: "Stainless steel bolt without image",
                            unitOfMeasure: "BOX",
                            status: "PUBLISHED",
                            displaySpecification: "100pcs / Box",
                            unitWeightKg: 0.5,
                            notes: "Created without image"
                          }
                        }
                      }
                  }
              }
          }

          #swagger.responses[201] = {
              description: 'Created successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data created successfully", description: "Success message" },
                              data: {
                                  type: "object",
                                  properties: {
                                      id: { type: "string", format: "uuid", nullable: false, example: "01947b99-1234-7890-a1b2-c3d4e5f67890", description: "Created Product Master UUID v7" },
                                      code: { type: "string", nullable: false, example: "PX1006407600XXXXW30", description: "Generated Product Code" }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[400] = { 
              description: 'Validation Error',
              content: {
                  "application/json": {
                      schema: { $ref: '#/components/schemas/ValidationErrorResponse' }
                  }
              }
          }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        ensureProductMasterAdminCreateEnabled()

        const result = await createProductMasterUseCase.execute(req.body)

        res.status(201).json({
            message: langHelper.t('DataCreatedSuccessfully'),
            data: result,
        })
    }

    /**
     * PUT /product-masters/:id
     * Update a product master
     */
    async handleUpdate(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Update product master'
          #swagger.description = 'Update product master details. Note: Dimension fields (Panel) are LOCKED if product has ever been PUBLISHED.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = { $ref: '#/components/parameters/id' }

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              name: { type: "string", example: "Panel PX 100mm Updated", description: "Product name" },
                              description: { type: "string", nullable: true, example: "Updated description", description: "Product description" },
                              unitOfMeasure: { type: "string", example: "PC", description: "Unit of measure" },
                              status: { type: "string", enum: ["DRAFT", "PUBLISHED", "INACTIVE"], description: "Product status" },
                              notes: { type: "string", nullable: true, example: "Adjusted thickness spec", description: "Internal notes" },
                              ImageUploadId: { type: "string", format: "uuid", nullable: true, example: "01947b99-1111-7890-a1b2-c3d4e5f67890", description: "Optional product image upload ID. Omit to keep current image, send UUID to replace, send null to remove image." },
                              
                              panelType: { type: "string", enum: ["XS", "XS_WATERPROOF", "XS_L_SHAPE", "XS_T_SHAPE", "X3", "X3_WATERPROOF", "X3_L_SHAPE", "X3_T_SHAPE", "X2", "X2_WATERPROOF", "X2_L_SHAPE", "X2_T_SHAPE", "X1", "X1_WATERPROOF", "X1_L_SHAPE", "X1_T_SHAPE", "UL", "UL_WATERPROOF", "UL_L_SHAPE", "UL_T_SHAPE"], nullable: true, example: "XS", description: "[PANEL] Panel type" },
                              thicknessMm: { type: "integer", nullable: true, example: 100, description: "[PANEL] Thickness (mm)" },
                              diameterMm: { type: "integer", nullable: true, example: 64, description: "[PANEL] Diameter (mm)" },
                              hollowCount: { type: "integer", nullable: true, example: 7, description: "[PANEL] Hollow Count" },
                              widthMm: { type: "integer", nullable: true, example: 600, description: "[PANEL] Width (mm)" },
                              wireType: { type: "string", enum: ["WIRED", "NON_WIRE", "NON_WIRE_V", "V_SHAPE", "TWELVE", "REAR", "NON_WIRE_V_GROOVE"], nullable: true, example: "V_SHAPE", description: "[PANEL] Wire Type" },
                              wiredCode: { type: "string", enum: ["00", "30", "45", "54", "60"], nullable: true, example: "54", description: "[PANEL] Wire Code (00=None, 30=3.0mm, 45=4.5mm, 54=5.4mm, 60=6.0mm)" },
                              dryWeightPerM2: { type: "number", nullable: true, example: 12.5, description: "[PANEL] Dry Weight (kg/m2)" },
                              lengthStepMm: { type: "integer", nullable: true, example: 50, description: "[PANEL] Length Step (mm)" },
                              minLengthMm: { type: "integer", nullable: true, example: 500, description: "[PANEL] Min Length (mm)" },
                              maxLengthMm: { type: "integer", nullable: true, example: 3300, description: "[PANEL] Max Length (mm)" },
                              
                              displaySpecification: { type: "string", nullable: true, example: "100 x 64 x 7 x 600 mm (V54)", description: "Display Spec" },
                              unitWeightKg: { type: "number", nullable: true, example: 0.55, description: "[ACCESSORY] Unit Weight (kg)" }
                          }
                      },
                      examples: {
                        "Update Panel Dimensions (Draft Only)": {
                          summary: "Update Panel Dimensions",
                          description: "Valid only if status is DRAFT and never PUBLISHED. Can update dimension fields.",
                          value: {
                            name: "Panel PX 100mm (Revised)",
                            description: "Revised description",
                            thicknessMm: 105,
                            dryWeightPerM2: 13.0,
                            notes: "Adjusted thickness spec"
                          }
                        },
                        "Update Accessory Details": {
                          summary: "Update Accessory",
                          value: {
                            name: "Fixing Bolt M8 x 20",
                            description: "Extended length bolt",
                            displaySpecification: "200pcs / Box",
                            unitWeightKg: 0.55,
                            notes: "Updated packing spec"
                          }
                        },
                        "Replace Product Image": {
                          summary: "Replace Product Image",
                          value: {
                            ImageUploadId: "01947b99-1111-7890-a1b2-c3d4e5f67890",
                            notes: "Replace current product image"
                          }
                        },
                        "Remove Product Image": {
                          summary: "Remove Product Image",
                          value: {
                            ImageUploadId: null,
                            notes: "Remove current product image"
                          }
                        },
                        "Publish Product": {
                          summary: "Change Status (Publish)",
                          description: "Publishing a product locks its dimension fields (for Panels).",
                          value: {
                            status: "PUBLISHED",
                            notes: "Ready for production"
                          }
                        },
                        "Reactivate Inactive (Status Only)": {
                          summary: "Reactivate Inactive Product",
                          description: "When status is INACTIVE, only status update is allowed.",
                          value: {
                            status: "DRAFT",
                            notes: "Reactivating for revision"
                          }
                        }
                      }
                  }
              }
          }

          #swagger.responses[200] = {
              description: 'Success',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", example: "Data updated successfully", description: "Success message" }
                          }
                      }
                  }
              }
          }
          #swagger.responses[400] = { 
              description: 'Validation Error / Locked Fields',
              content: {
                  "application/json": {
                      schema: { $ref: '#/components/schemas/ValidationErrorResponse' }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        await updateProductMasterUseCase.execute(req.params.id, req.body)

        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
        })
    }

    async handleDelete(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Soft-delete product master'
          #swagger.description = 'Soft-deletes a product master by ID. The row is retained and can be restored later.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
              in: 'path',
              required: true,
              type: 'string',
              format: 'uuid',
              description: 'Product Master ID',
              example: '01947b99-1234-7890-a1b2-c3d4e5f67890'
          }

          #swagger.responses[200] = {
              description: 'Product master soft-deleted successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Success message", example: "Data deleted successfully" }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        ensureProductMasterAdminDeleteEnabled()

        await softDeleteProductMasterUseCase.execute(req.params.id)

        res.json({
            message: langHelper.t('DataDeletedSuccessfully'),
        })
    }

    async handleBulkDelete(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Bulk soft-delete product masters'
          #swagger.description = 'Soft-deletes multiple product masters in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["ids"],
                          properties: {
                              ids: {
                                  type: "array",
                                  description: "Product master IDs to soft-delete. Maximum 100 IDs per request.",
                                  minItems: 1,
                                  maxItems: 100,
                                  items: {
                                      type: "string",
                                      format: "uuid",
                                      description: "Product Master ID",
                                      example: "01947b99-1234-7890-a1b2-c3d4e5f67890"
                                  },
                                  example: ["01947b99-1234-7890-a1b2-c3d4e5f67890", "01947b99-9999-8888-b2c3-d4e5f6789012"]
                              }
                          }
                      }
                  }
              }
          }

          #swagger.responses[200] = {
              description: 'Product masters soft-deleted successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Success message", example: "Data deleted successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      count: { type: "integer", description: "Total product masters soft-deleted", example: 2 }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        ensureProductMasterAdminDeleteEnabled()

        const result = await bulkSoftDeleteProductMasterUseCase.execute(req.body)

        res.json({
            message: langHelper.t('DataDeletedSuccessfully'),
            data: result,
        })
    }

    async handleRestore(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Restore a soft-deleted product master'
          #swagger.description = 'Restores one previously soft-deleted product master by ID.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['id'] = {
              in: 'path',
              required: true,
              type: 'string',
              format: 'uuid',
              description: 'Product Master ID',
              example: '01947b99-1234-7890-a1b2-c3d4e5f67890'
          }

          #swagger.responses[200] = {
              description: 'Product master restored successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Success message", example: "Data updated successfully" }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        ensureProductMasterAdminDeleteEnabled()

        await restoreProductMasterUseCase.execute(req.params.id)

        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
        })
    }

    async handleBulkRestore(req: Request, res: Response) {
        /*
          #swagger.tags = ['ProductMaster']
          #swagger.summary = 'Bulk restore product masters'
          #swagger.description = 'Restores multiple soft-deleted product masters in one request. The operation is atomic: if one ID is invalid, the whole request is rolled back.'
          #swagger.security = [{ bearerAuth: [] }]

          #swagger.requestBody = {
              required: true,
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          required: ["ids"],
                          properties: {
                              ids: {
                                  type: "array",
                                  description: "Product master IDs to restore. Maximum 100 IDs per request.",
                                  minItems: 1,
                                  maxItems: 100,
                                  items: {
                                      type: "string",
                                      format: "uuid",
                                      description: "Product Master ID",
                                      example: "01947b99-1234-7890-a1b2-c3d4e5f67890"
                                  },
                                  example: ["01947b99-1234-7890-a1b2-c3d4e5f67890", "01947b99-9999-8888-b2c3-d4e5f6789012"]
                              }
                          }
                      }
                  }
              }
          }

          #swagger.responses[200] = {
              description: 'Product masters restored successfully',
              content: {
                  "application/json": {
                      schema: {
                          type: "object",
                          properties: {
                              message: { type: "string", description: "Success message", example: "Data updated successfully" },
                              data: {
                                  type: "object",
                                  properties: {
                                      count: { type: "integer", description: "Total product masters restored", example: 2 }
                                  }
                              }
                          }
                      }
                  }
              }
          }
          #swagger.responses[401] = { $ref: '#/components/responses/401' }
          #swagger.responses[404] = { $ref: '#/components/responses/404' }
          #swagger.responses[422] = { $ref: '#/components/responses/422' }
          #swagger.responses[500] = { $ref: '#/components/responses/500' }
        */
        ensureProductMasterAdminDeleteEnabled()

        const result = await bulkRestoreProductMasterUseCase.execute(req.body)

        res.json({
            message: langHelper.t('DataUpdatedSuccessfully'),
            data: result,
        })
    }
}

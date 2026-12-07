import { Request, Response } from 'express'
import { langHelper } from '../../helpers/LangHelper'
import { getCustomerComplaintSummaryUseCase } from '../../usecases/reports/customerComplaint/GetCustomerComplaintSummaryUseCase'
import { getCustomerComplaintTrendUseCase } from '../../usecases/reports/customerComplaint/GetCustomerComplaintTrendUseCase'
import { getCustomerComplaintTopProductsUseCase } from '../../usecases/reports/customerComplaint/GetCustomerComplaintTopProductsUseCase'
import { listCustomerComplaintDetailsUseCase } from '../../usecases/reports/customerComplaint/ListCustomerComplaintDetailsUseCase'

export default class CustomerComplaintReportController {
    async handleSummary(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']

          #swagger.summary = "Customer complaint summary"

          #swagger.description = "Returns KPI, four-status distribution, and reason donut counts per claim item. SUBMITTED is excluded; both claim types are included. Reason chips do not affect this endpoint. Requires reports.customer_complaint.read."

          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive start local date between 1001-01-01 and 9998-12-31; maximum range is 6 calendar months",
            "example": "2026-10-01",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['dateTo'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive end local date between 1001-01-01 and 9998-12-31; must be on/after dateFrom",
            "example": "2026-10-09",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['category'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Product category; affects the entire dashboard",
            "example": "PANEL",
            "enum": [
              "PANEL",
              "ACCESSORY"
            ],
            "default": "PANEL",
            "nullable": false
          }

          #swagger.parameters['timezone'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Supported browser IANA timezone for date boundaries/buckets; trimmed, 1-100 characters. Omitted uses APP_TZ.",
            "example": "Asia/Jakarta",
            "nullable": false,
            "minLength": 1,
            "maxLength": 100
          }

          #swagger.responses[200] = {
            "description": "Report retrieved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Successful report response",
                  "required": [
                    "message",
                    "data"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized success message",
                      "example": "Data retrieved successfully",
                      "nullable": false
                    },
                    "data": {
                      "type": "object",
                      "description": "Claim-item counts by current status and reason",
                      "required": [
                        "totalComplaints",
                        "statusCounts",
                        "reasonDistribution"
                      ],
                      "properties": {
                        "totalComplaints": {
                          "type": "integer",
                          "minimum": 0,
                          "description": "All included claim items; equals status and reason count sums",
                          "example": 8,
                          "nullable": false
                        },
                        "statusCounts": {
                          "type": "object",
                          "description": "Counts of the four included current statuses",
                          "required": [
                            "underReview",
                            "approved",
                            "rejected",
                            "cancelled"
                          ],
                          "properties": {
                            "underReview": {
                              "type": "integer",
                              "minimum": 0,
                              "description": "UNDER_REVIEW count; excludes SUBMITTED",
                              "example": 2,
                              "nullable": false
                            },
                            "approved": {
                              "type": "integer",
                              "minimum": 0,
                              "description": "APPROVED count",
                              "example": 3,
                              "nullable": false
                            },
                            "rejected": {
                              "type": "integer",
                              "minimum": 0,
                              "description": "REJECTED count",
                              "example": 2,
                              "nullable": false
                            },
                            "cancelled": {
                              "type": "integer",
                              "minimum": 0,
                              "description": "CANCELLED count",
                              "example": 1,
                              "nullable": false
                            }
                          },
                          "nullable": false,
                          "example": {
                            "underReview": 2,
                            "approved": 3,
                            "rejected": 2,
                            "cancelled": 1
                          }
                        },
                        "reasonDistribution": {
                          "type": "array",
                          "description": "All reasons for selected category, including zero counts",
                          "items": {
                            "type": "object",
                            "description": "Reason distribution",
                            "required": [
                              "reasonCode",
                              "label",
                              "count",
                              "percentage"
                            ],
                            "properties": {
                              "reasonCode": {
                                "type": "string",
                                "description": "Canonical reason code; must belong to the selected category",
                                "example": "CRACK_BROKEN_PANEL",
                                "enum": [
                                  "CRACK_BROKEN_PANEL",
                                  "SURFACE_FLATNESS",
                                  "CHIPPED_EDGES",
                                  "POROUS_SURFACE",
                                  "STAINED_SURFACE",
                                  "TOO_COARSE",
                                  "NOT_STICKY",
                                  "SLOW_SETTING",
                                  "OTHERS"
                                ],
                                "nullable": false
                              },
                              "label": {
                                "type": "string",
                                "description": "Canonical English reason label",
                                "example": "Crack / Broken Panel",
                                "nullable": false
                              },
                              "count": {
                                "type": "integer",
                                "minimum": 0,
                                "description": "Complaint-item count for reason",
                                "example": 3,
                                "nullable": false
                              },
                              "percentage": {
                                "type": "number",
                                "minimum": 0,
                                "maximum": 100,
                                "description": "Count divided by total times 100, rounded to 2 decimals; zero when total is zero",
                                "example": 37.5,
                                "nullable": false
                              }
                            },
                            "nullable": false,
                            "example": {
                              "reasonCode": "CRACK_BROKEN_PANEL",
                              "label": "Crack / Broken Panel",
                              "count": 3,
                              "percentage": 37.5
                            }
                          },
                          "nullable": false,
                          "example": [
                            {
                              "reasonCode": "CRACK_BROKEN_PANEL",
                              "label": "Crack / Broken Panel",
                              "count": 3,
                              "percentage": 37.5
                            },
                            {
                              "reasonCode": "SURFACE_FLATNESS",
                              "label": "Surface Flatness",
                              "count": 1,
                              "percentage": 12.5
                            },
                            {
                              "reasonCode": "CHIPPED_EDGES",
                              "label": "Chipped Edges",
                              "count": 2,
                              "percentage": 25
                            },
                            {
                              "reasonCode": "POROUS_SURFACE",
                              "label": "Porous Surface",
                              "count": 1,
                              "percentage": 12.5
                            },
                            {
                              "reasonCode": "STAINED_SURFACE",
                              "label": "Stained Surface",
                              "count": 1,
                              "percentage": 12.5
                            }
                          ]
                        }
                      },
                      "nullable": false,
                      "example": {
                        "totalComplaints": 8,
                        "statusCounts": {
                          "underReview": 2,
                          "approved": 3,
                          "rejected": 2,
                          "cancelled": 1
                        },
                        "reasonDistribution": [
                          {
                            "reasonCode": "CRACK_BROKEN_PANEL",
                            "label": "Crack / Broken Panel",
                            "count": 3,
                            "percentage": 37.5
                          },
                          {
                            "reasonCode": "SURFACE_FLATNESS",
                            "label": "Surface Flatness",
                            "count": 1,
                            "percentage": 12.5
                          },
                          {
                            "reasonCode": "CHIPPED_EDGES",
                            "label": "Chipped Edges",
                            "count": 2,
                            "percentage": 25
                          },
                          {
                            "reasonCode": "POROUS_SURFACE",
                            "label": "Porous Surface",
                            "count": 1,
                            "percentage": 12.5
                          },
                          {
                            "reasonCode": "STAINED_SURFACE",
                            "label": "Stained Surface",
                            "count": 1,
                            "percentage": 12.5
                          }
                        ]
                      }
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Data retrieved successfully",
                    "data": {
                      "totalComplaints": 8,
                      "statusCounts": {
                        "underReview": 2,
                        "approved": 3,
                        "rejected": 2,
                        "cancelled": 1
                      },
                      "reasonDistribution": [
                        {
                          "reasonCode": "CRACK_BROKEN_PANEL",
                          "label": "Crack / Broken Panel",
                          "count": 3,
                          "percentage": 37.5
                        },
                        {
                          "reasonCode": "SURFACE_FLATNESS",
                          "label": "Surface Flatness",
                          "count": 1,
                          "percentage": 12.5
                        },
                        {
                          "reasonCode": "CHIPPED_EDGES",
                          "label": "Chipped Edges",
                          "count": 2,
                          "percentage": 25
                        },
                        {
                          "reasonCode": "POROUS_SURFACE",
                          "label": "Porous Surface",
                          "count": 1,
                          "percentage": 12.5
                        },
                        {
                          "reasonCode": "STAINED_SURFACE",
                          "label": "Stained Surface",
                          "count": 1,
                          "percentage": 12.5
                        }
                      ]
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }

          #swagger.responses[403] = { $ref: '#/components/responses/403' }

          #swagger.responses[422] = { $ref: '#/components/responses/422' }

          #swagger.responses[500] = { $ref: '#/components/responses/500' }

          #swagger.responses[503] = {
            "description": "Service unavailable; retained contract response for compatibility",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Unavailable report",
                  "required": [
                    "message"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized unavailable message",
                      "example": "Customer complaint report is not yet available.",
                      "nullable": false
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Customer complaint report is not yet available."
                  }
                }
              }
            }
          }
        */
        const data = await getCustomerComplaintSummaryUseCase.execute(req.query)
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }

    async handleTrend(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']

          #swagger.summary = "Customer complaint trend"

          #swagger.description = "Groups included claim items by submission createdAt in the requested timezone. Approved counts use current APPROVED status, not approval dates. Weeks start Monday; partial periods are clipped and empty periods are zero-filled. Earlier values can change with status. Requires reports.customer_complaint.read."

          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive start local date between 1001-01-01 and 9998-12-31; maximum range is 6 calendar months",
            "example": "2026-10-01",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['dateTo'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive end local date between 1001-01-01 and 9998-12-31; must be on/after dateFrom",
            "example": "2026-10-09",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['category'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Product category; affects the entire dashboard",
            "example": "PANEL",
            "enum": [
              "PANEL",
              "ACCESSORY"
            ],
            "default": "PANEL",
            "nullable": false
          }

          #swagger.parameters['timezone'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Supported browser IANA timezone for date boundaries/buckets; trimmed, 1-100 characters. Omitted uses APP_TZ.",
            "example": "Asia/Jakarta",
            "nullable": false,
            "minLength": 1,
            "maxLength": 100
          }

          #swagger.parameters['granularity'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Local calendar grouping; changes trend only",
            "example": "daily",
            "enum": [
              "daily",
              "weekly",
              "monthly"
            ],
            "default": "daily",
            "nullable": false
          }

          #swagger.responses[200] = {
            "description": "Report retrieved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Successful report response",
                  "required": [
                    "message",
                    "data"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized success message",
                      "example": "Data retrieved successfully",
                      "nullable": false
                    },
                    "data": {
                      "type": "array",
                      "description": "Ascending local periods, including empty periods",
                      "items": {
                        "type": "object",
                        "description": "Complaint trend period",
                        "required": [
                          "period",
                          "complaintsReceived",
                          "approvedReplacementClaims"
                        ],
                        "properties": {
                          "period": {
                            "type": "string",
                            "description": "Daily YYYY-MM-DD, weekly Monday YYYY-MM-DD, monthly YYYY-MM; not a UTC timestamp",
                            "example": "2026-10-01",
                            "nullable": false
                          },
                          "complaintsReceived": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Included complaint items grouped by claim submission date",
                            "example": 4,
                            "nullable": false
                          },
                          "approvedReplacementClaims": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Currently APPROVED complaint items grouped by submission date, not approval date",
                            "example": 2,
                            "nullable": false
                          }
                        },
                        "nullable": false,
                        "example": {
                          "period": "2026-10-01",
                          "complaintsReceived": 4,
                          "approvedReplacementClaims": 2
                        }
                      },
                      "nullable": false,
                      "example": [
                        {
                          "period": "2026-10-01",
                          "complaintsReceived": 4,
                          "approvedReplacementClaims": 2
                        }
                      ]
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Data retrieved successfully",
                    "data": [
                      {
                        "period": "2026-10-01",
                        "complaintsReceived": 4,
                        "approvedReplacementClaims": 2
                      }
                    ]
                  }
                }
              }
            }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }

          #swagger.responses[403] = { $ref: '#/components/responses/403' }

          #swagger.responses[422] = { $ref: '#/components/responses/422' }

          #swagger.responses[500] = { $ref: '#/components/responses/500' }

          #swagger.responses[503] = {
            "description": "Service unavailable; retained contract response for compatibility",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Unavailable report",
                  "required": [
                    "message"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized unavailable message",
                      "example": "Customer complaint report is not yet available.",
                      "nullable": false
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Customer complaint report is not yet available."
                  }
                }
              }
            }
          }
        */
        const data = await getCustomerComplaintTrendUseCase.execute(req.query)
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }

    async handleTopProducts(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']

          #swagger.summary = "Customer complaint top products"

          #swagger.description = "Returns top 10 entries by sum of claimQty, with stable code/key ties. Panel variants remain distinct; Accessories with historical different UOMs form separate product/UOM entries. Numeric accessory quantities rank without conversion. Uses stored OrderItem snapshots; excludes SUBMITTED. Requires reports.customer_complaint.read."

          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive start local date between 1001-01-01 and 9998-12-31; maximum range is 6 calendar months",
            "example": "2026-10-01",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['dateTo'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive end local date between 1001-01-01 and 9998-12-31; must be on/after dateFrom",
            "example": "2026-10-09",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['category'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Product category; affects the entire dashboard",
            "example": "PANEL",
            "enum": [
              "PANEL",
              "ACCESSORY"
            ],
            "default": "PANEL",
            "nullable": false
          }

          #swagger.parameters['timezone'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Supported browser IANA timezone for date boundaries/buckets; trimmed, 1-100 characters. Omitted uses APP_TZ.",
            "example": "Asia/Jakarta",
            "nullable": false,
            "minLength": 1,
            "maxLength": 100
          }

          #swagger.parameters['reasonCode'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Canonical reason for selected category; omit for All types. Filters ranking/details only.",
            "example": "CRACK_BROKEN_PANEL",
            "enum": [
              "CRACK_BROKEN_PANEL",
              "SURFACE_FLATNESS",
              "CHIPPED_EDGES",
              "POROUS_SURFACE",
              "STAINED_SURFACE",
              "TOO_COARSE",
              "NOT_STICKY",
              "SLOW_SETTING",
              "OTHERS"
            ],
            "nullable": false
          }

          #swagger.responses[200] = {
            "description": "Report retrieved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Successful report response",
                  "required": [
                    "message",
                    "data"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized success message",
                      "example": "Data retrieved successfully",
                      "nullable": false
                    },
                    "data": {
                      "type": "array",
                      "description": "Up to 10 numeric-quantity-ranked product/UOM entries; no Others bucket",
                      "items": {
                        "type": "object",
                        "description": "Ranked product snapshot",
                        "required": [
                          "rank",
                          "productKey",
                          "ProductMasterId",
                          "ItemId",
                          "category",
                          "productName",
                          "productCode",
                          "uom",
                          "totalQuantity",
                          "complaintCount"
                        ],
                        "properties": {
                          "rank": {
                            "type": "integer",
                            "minimum": 1,
                            "description": "One-based rank; quantity descending then code/key for stable ties",
                            "example": 1,
                            "maximum": 10,
                            "nullable": false
                          },
                          "productKey": {
                            "type": "string",
                            "description": "Opaque deterministic variant/product-and-UOM key; FE must not parse it",
                            "example": "PANEL:019a0030-0000-7000-8000-000000000001:1500",
                            "nullable": false
                          },
                          "ProductMasterId": {
                            "type": "string",
                            "description": "Stored Product Master identity",
                            "example": "019a0030-0000-7000-8000-000000000001",
                            "format": "uuid",
                            "nullable": false
                          },
                          "ItemId": {
                            "type": "string",
                            "description": "Stored Panel Item identity; null for Accessories or historical unbound variants",
                            "example": "019a0030-0000-7000-8000-000000000001",
                            "format": "uuid",
                            "nullable": true
                          },
                          "category": {
                            "type": "string",
                            "description": "Stored OrderItem category",
                            "example": "PANEL",
                            "enum": [
                              "PANEL",
                              "ACCESSORY"
                            ],
                            "nullable": false
                          },
                          "productName": {
                            "type": "string",
                            "description": "Stored OrderItem product name",
                            "example": "Joe Green Wall Panel",
                            "nullable": false
                          },
                          "productCode": {
                            "type": "string",
                            "description": "Panel itemCode or accessory snapProductCode; null if historical code is missing",
                            "example": "PC10064076001500N00",
                            "nullable": true
                          },
                          "uom": {
                            "type": "string",
                            "description": "PCS for Panel; stored accessory UOM, null if missing",
                            "example": "PCS",
                            "nullable": true
                          },
                          "totalQuantity": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Sum of claimQty; no conversion across different accessory units",
                            "example": 10,
                            "nullable": false
                          },
                          "complaintCount": {
                            "type": "integer",
                            "minimum": 0,
                            "description": "Number of matching claim-item rows",
                            "example": 2,
                            "nullable": false
                          }
                        },
                        "nullable": false,
                        "example": {
                          "rank": 1,
                          "productKey": "PANEL:019a0030-0000-7000-8000-000000000001:1500",
                          "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                          "ItemId": "019a0030-0000-7000-8000-000000000001",
                          "category": "PANEL",
                          "productName": "Joe Green Wall Panel",
                          "productCode": "PC10064076001500N00",
                          "uom": "PCS",
                          "totalQuantity": 10,
                          "complaintCount": 2
                        }
                      },
                      "nullable": false,
                      "example": [
                        {
                          "rank": 1,
                          "productKey": "PANEL:019a0030-0000-7000-8000-000000000001:1500",
                          "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                          "ItemId": "019a0030-0000-7000-8000-000000000001",
                          "category": "PANEL",
                          "productName": "Joe Green Wall Panel",
                          "productCode": "PC10064076001500N00",
                          "uom": "PCS",
                          "totalQuantity": 10,
                          "complaintCount": 2
                        }
                      ]
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Data retrieved successfully",
                    "data": [
                      {
                        "rank": 1,
                        "productKey": "PANEL:019a0030-0000-7000-8000-000000000001:1500",
                        "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                        "ItemId": "019a0030-0000-7000-8000-000000000001",
                        "category": "PANEL",
                        "productName": "Joe Green Wall Panel",
                        "productCode": "PC10064076001500N00",
                        "uom": "PCS",
                        "totalQuantity": 10,
                        "complaintCount": 2
                      }
                    ]
                  }
                }
              }
            }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }

          #swagger.responses[403] = { $ref: '#/components/responses/403' }

          #swagger.responses[422] = { $ref: '#/components/responses/422' }

          #swagger.responses[500] = { $ref: '#/components/responses/500' }

          #swagger.responses[503] = {
            "description": "Service unavailable; retained contract response for compatibility",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Unavailable report",
                  "required": [
                    "message"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized unavailable message",
                      "example": "Customer complaint report is not yet available.",
                      "nullable": false
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Customer complaint report is not yet available."
                  }
                }
              }
            }
          }
        */
        const data = await getCustomerComplaintTopProductsUseCase.execute(req.query)
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }

    async handleDetails(req: Request, res: Response) {
        /*
          #swagger.tags = ['Reports']

          #swagger.summary = "Customer complaint detailed reports"

          #swagger.description = "Returns one row per included claim item, newest claim submission first, then claim-item id descending. Fixed page size 10. Includes soft-deleted customer/project references; code/UOM/reference fields can be null. Quantity is claimQty. SUBMITTED is excluded. Requires reports.customer_complaint.read."

          #swagger.security = [{ bearerAuth: [] }]

          #swagger.parameters['dateFrom'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive start local date between 1001-01-01 and 9998-12-31; maximum range is 6 calendar months",
            "example": "2026-10-01",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['dateTo'] = {
            "in": "query",
            "required": true,
            "type": "string",
            "description": "Inclusive end local date between 1001-01-01 and 9998-12-31; must be on/after dateFrom",
            "example": "2026-10-09",
            "format": "date",
            "nullable": false
          }

          #swagger.parameters['category'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Product category; affects the entire dashboard",
            "example": "PANEL",
            "enum": [
              "PANEL",
              "ACCESSORY"
            ],
            "default": "PANEL",
            "nullable": false
          }

          #swagger.parameters['timezone'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Supported browser IANA timezone for date boundaries/buckets; trimmed, 1-100 characters. Omitted uses APP_TZ.",
            "example": "Asia/Jakarta",
            "nullable": false,
            "minLength": 1,
            "maxLength": 100
          }

          #swagger.parameters['reasonCode'] = {
            "in": "query",
            "required": false,
            "type": "string",
            "description": "Canonical reason for selected category; omit for All types. Filters ranking/details only.",
            "example": "CRACK_BROKEN_PANEL",
            "enum": [
              "CRACK_BROKEN_PANEL",
              "SURFACE_FLATNESS",
              "CHIPPED_EDGES",
              "POROUS_SURFACE",
              "STAINED_SURFACE",
              "TOO_COARSE",
              "NOT_STICKY",
              "SLOW_SETTING",
              "OTHERS"
            ],
            "nullable": false
          }

          #swagger.parameters['page'] = {
            "in": "query",
            "required": false,
            "type": "integer",
            "minimum": 1,
            "description": "Positive integer page; fixed pageSize 10. Unknown query fields are ignored.",
            "example": 1,
            "maximum": 900719925474099,
            "default": 1,
            "nullable": false
          }

          #swagger.responses[200] = {
            "description": "Report retrieved successfully",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Successful report response",
                  "required": [
                    "message",
                    "data"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized success message",
                      "example": "Data retrieved successfully",
                      "nullable": false
                    },
                    "data": {
                      "type": "object",
                      "description": "Fixed-size pagination",
                      "required": [
                        "count",
                        "records",
                        "page",
                        "pageSize",
                        "pageNum"
                      ],
                      "properties": {
                        "count": {
                          "type": "integer",
                          "minimum": 0,
                          "description": "Total filtered claim-item rows",
                          "example": 21,
                          "nullable": false
                        },
                        "records": {
                          "type": "array",
                          "description": "At most 10 detail records; empty if requested page exceeds result",
                          "items": {
                            "type": "object",
                            "description": "One included claim item",
                            "required": [
                              "id",
                              "replacementClaimId",
                              "OrderId",
                              "orderCode",
                              "replacementCode",
                              "createdAt",
                              "CustomerId",
                              "customerCompany",
                              "ProjectId",
                              "projectName",
                              "ProductMasterId",
                              "ItemId",
                              "category",
                              "productName",
                              "productCode",
                              "uom",
                              "reasonCode",
                              "reasonLabel",
                              "quantity",
                              "status"
                            ],
                            "properties": {
                              "id": {
                                "type": "string",
                                "description": "Claim-item UUID, unique table row key",
                                "example": "019a0030-0000-7000-8000-000000000001",
                                "format": "uuid",
                                "nullable": false
                              },
                              "replacementClaimId": {
                                "type": "string",
                                "description": "Claim-header UUID",
                                "example": "019a0030-0000-7000-8000-000000000001",
                                "format": "uuid",
                                "nullable": false
                              },
                              "OrderId": {
                                "type": "string",
                                "description": "Order database BIGINT represented as a decimal string to preserve precision",
                                "example": "300",
                                "pattern": "^[0-9]+$",
                                "nullable": false
                              },
                              "orderCode": {
                                "type": "string",
                                "description": "Business Order ID shown in the UI",
                                "example": "H038/03/2026/08/000001",
                                "nullable": false
                              },
                              "replacementCode": {
                                "type": "string",
                                "description": "Persisted approval-generated claim code; null until assigned",
                                "example": "RPLC-H038/03/2026/08/000001-1",
                                "nullable": true
                              },
                              "createdAt": {
                                "type": "string",
                                "description": "Claim submission timestamp in UTC; FE formats in request timezone",
                                "example": "2026-10-01T16:30:00.000Z",
                                "format": "date-time",
                                "nullable": false
                              },
                              "CustomerId": {
                                "type": "string",
                                "description": "Customer reference; null if unavailable",
                                "example": "019a0030-0000-7000-8000-000000000001",
                                "format": "uuid",
                                "nullable": true
                              },
                              "customerCompany": {
                                "type": "string",
                                "description": "Current persisted customer company, including soft-deleted records; null if missing",
                                "example": "Example Construction",
                                "nullable": true
                              },
                              "ProjectId": {
                                "type": "string",
                                "description": "Project reference; null if unavailable",
                                "example": "019a0030-0000-7000-8000-000000000001",
                                "format": "uuid",
                                "nullable": true
                              },
                              "projectName": {
                                "type": "string",
                                "description": "Current persisted project name, including soft-deleted records; null if missing",
                                "example": "Example Project",
                                "nullable": true
                              },
                              "ProductMasterId": {
                                "type": "string",
                                "description": "Stored Product Master identity",
                                "example": "019a0030-0000-7000-8000-000000000001",
                                "format": "uuid",
                                "nullable": false
                              },
                              "ItemId": {
                                "type": "string",
                                "description": "Stored Panel Item identity; null for Accessories or historical unbound variants",
                                "example": "019a0030-0000-7000-8000-000000000001",
                                "format": "uuid",
                                "nullable": true
                              },
                              "category": {
                                "type": "string",
                                "description": "Stored OrderItem category",
                                "example": "PANEL",
                                "enum": [
                                  "PANEL",
                                  "ACCESSORY"
                                ],
                                "nullable": false
                              },
                              "productName": {
                                "type": "string",
                                "description": "Stored OrderItem product name",
                                "example": "Joe Green Wall Panel",
                                "nullable": false
                              },
                              "productCode": {
                                "type": "string",
                                "description": "Panel itemCode or accessory snapProductCode; null if historical code is missing",
                                "example": "PC10064076001500N00",
                                "nullable": true
                              },
                              "uom": {
                                "type": "string",
                                "description": "PCS for Panel; stored accessory UOM, null if missing",
                                "example": "PCS",
                                "nullable": true
                              },
                              "reasonCode": {
                                "type": "string",
                                "description": "Canonical reason code; must belong to the selected category",
                                "example": "CRACK_BROKEN_PANEL",
                                "enum": [
                                  "CRACK_BROKEN_PANEL",
                                  "SURFACE_FLATNESS",
                                  "CHIPPED_EDGES",
                                  "POROUS_SURFACE",
                                  "STAINED_SURFACE",
                                  "TOO_COARSE",
                                  "NOT_STICKY",
                                  "SLOW_SETTING",
                                  "OTHERS"
                                ],
                                "nullable": false
                              },
                              "reasonLabel": {
                                "type": "string",
                                "description": "Canonical English label",
                                "example": "Crack / Broken Panel",
                                "nullable": false
                              },
                              "quantity": {
                                "type": "integer",
                                "minimum": 0,
                                "description": "This claim item's claimQty, not approvedQty",
                                "example": 3,
                                "nullable": false
                              },
                              "status": {
                                "type": "string",
                                "description": "Current claim status; SUBMITTED is never returned",
                                "example": "UNDER_REVIEW",
                                "enum": [
                                  "UNDER_REVIEW",
                                  "APPROVED",
                                  "REJECTED",
                                  "CANCELLED"
                                ],
                                "nullable": false
                              }
                            },
                            "nullable": false,
                            "example": {
                              "id": "019a0030-0000-7000-8000-000000000001",
                              "replacementClaimId": "019a0030-0000-7000-8000-000000000001",
                              "OrderId": "300",
                              "orderCode": "H038/03/2026/08/000001",
                              "replacementCode": "RPLC-H038/03/2026/08/000001-1",
                              "createdAt": "2026-10-01T16:30:00.000Z",
                              "CustomerId": "019a0030-0000-7000-8000-000000000001",
                              "customerCompany": "Example Construction",
                              "ProjectId": "019a0030-0000-7000-8000-000000000001",
                              "projectName": "Example Project",
                              "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                              "ItemId": "019a0030-0000-7000-8000-000000000001",
                              "category": "PANEL",
                              "productName": "Joe Green Wall Panel",
                              "productCode": "PC10064076001500N00",
                              "uom": "PCS",
                              "reasonCode": "CRACK_BROKEN_PANEL",
                              "reasonLabel": "Crack / Broken Panel",
                              "quantity": 3,
                              "status": "UNDER_REVIEW"
                            }
                          },
                          "nullable": false,
                          "example": [
                            {
                              "id": "019a0030-0000-7000-8000-000000000001",
                              "replacementClaimId": "019a0030-0000-7000-8000-000000000001",
                              "OrderId": "300",
                              "orderCode": "H038/03/2026/08/000001",
                              "replacementCode": "RPLC-H038/03/2026/08/000001-1",
                              "createdAt": "2026-10-01T16:30:00.000Z",
                              "CustomerId": "019a0030-0000-7000-8000-000000000001",
                              "customerCompany": "Example Construction",
                              "ProjectId": "019a0030-0000-7000-8000-000000000001",
                              "projectName": "Example Project",
                              "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                              "ItemId": "019a0030-0000-7000-8000-000000000001",
                              "category": "PANEL",
                              "productName": "Joe Green Wall Panel",
                              "productCode": "PC10064076001500N00",
                              "uom": "PCS",
                              "reasonCode": "CRACK_BROKEN_PANEL",
                              "reasonLabel": "Crack / Broken Panel",
                              "quantity": 3,
                              "status": "UNDER_REVIEW"
                            }
                          ]
                        },
                        "page": {
                          "type": "integer",
                          "minimum": 1,
                          "description": "Requested page",
                          "example": 1,
                          "nullable": false
                        },
                        "pageSize": {
                          "type": "integer",
                          "minimum": 0,
                          "description": "Always 10",
                          "example": 10,
                          "enum": [
                            10
                          ],
                          "nullable": false
                        },
                        "pageNum": {
                          "type": "integer",
                          "minimum": 0,
                          "description": "Ceiling of count / 10; zero when count is zero",
                          "example": 3,
                          "nullable": false
                        }
                      },
                      "nullable": false,
                      "example": {
                        "count": 1,
                        "records": [
                          {
                            "id": "019a0030-0000-7000-8000-000000000001",
                            "replacementClaimId": "019a0030-0000-7000-8000-000000000001",
                            "OrderId": "300",
                            "orderCode": "H038/03/2026/08/000001",
                            "replacementCode": "RPLC-H038/03/2026/08/000001-1",
                            "createdAt": "2026-10-01T16:30:00.000Z",
                            "CustomerId": "019a0030-0000-7000-8000-000000000001",
                            "customerCompany": "Example Construction",
                            "ProjectId": "019a0030-0000-7000-8000-000000000001",
                            "projectName": "Example Project",
                            "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                            "ItemId": "019a0030-0000-7000-8000-000000000001",
                            "category": "PANEL",
                            "productName": "Joe Green Wall Panel",
                            "productCode": "PC10064076001500N00",
                            "uom": "PCS",
                            "reasonCode": "CRACK_BROKEN_PANEL",
                            "reasonLabel": "Crack / Broken Panel",
                            "quantity": 3,
                            "status": "UNDER_REVIEW"
                          }
                        ],
                        "page": 1,
                        "pageSize": 10,
                        "pageNum": 1
                      }
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Data retrieved successfully",
                    "data": {
                      "count": 1,
                      "records": [
                        {
                          "id": "019a0030-0000-7000-8000-000000000001",
                          "replacementClaimId": "019a0030-0000-7000-8000-000000000001",
                          "OrderId": "300",
                          "orderCode": "H038/03/2026/08/000001",
                          "replacementCode": "RPLC-H038/03/2026/08/000001-1",
                          "createdAt": "2026-10-01T16:30:00.000Z",
                          "CustomerId": "019a0030-0000-7000-8000-000000000001",
                          "customerCompany": "Example Construction",
                          "ProjectId": "019a0030-0000-7000-8000-000000000001",
                          "projectName": "Example Project",
                          "ProductMasterId": "019a0030-0000-7000-8000-000000000001",
                          "ItemId": "019a0030-0000-7000-8000-000000000001",
                          "category": "PANEL",
                          "productName": "Joe Green Wall Panel",
                          "productCode": "PC10064076001500N00",
                          "uom": "PCS",
                          "reasonCode": "CRACK_BROKEN_PANEL",
                          "reasonLabel": "Crack / Broken Panel",
                          "quantity": 3,
                          "status": "UNDER_REVIEW"
                        }
                      ],
                      "page": 1,
                      "pageSize": 10,
                      "pageNum": 1
                    }
                  }
                }
              }
            }
          }

          #swagger.responses[401] = { $ref: '#/components/responses/401' }

          #swagger.responses[403] = { $ref: '#/components/responses/403' }

          #swagger.responses[422] = { $ref: '#/components/responses/422' }

          #swagger.responses[500] = { $ref: '#/components/responses/500' }

          #swagger.responses[503] = {
            "description": "Service unavailable; retained contract response for compatibility",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "description": "Unavailable report",
                  "required": [
                    "message"
                  ],
                  "properties": {
                    "message": {
                      "type": "string",
                      "description": "Localized unavailable message",
                      "example": "Customer complaint report is not yet available.",
                      "nullable": false
                    }
                  },
                  "nullable": false,
                  "example": {
                    "message": "Customer complaint report is not yet available."
                  }
                }
              }
            }
          }
        */
        const data = await listCustomerComplaintDetailsUseCase.execute(req.query)
        res.json({ message: langHelper.t('DataRetrievedSuccessfully'), data })
    }

}

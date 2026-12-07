import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import { sendTestEmailUseCase } from '../../usecases/email'
import { previewOrderEmailTemplateUseCase } from '../../usecases/orderEmail'
import { validate } from '../../helpers/ZodHelper'
import { PreviewOrderEmailTemplateSchema } from '../../schemas/EmailSchema'

/**
 * EmailTestController - Manual email testing endpoint
 * Mounted only in non-production environment.
 */
export default class EmailTestController extends ApiController {
  /**
   * Send a manual test email
   */
  async handleSendTest(req: Request, res: Response) {
    /*
      #swagger.tags = ['Email']
      #swagger.summary = 'Send manual test email'
      #swagger.description = 'Sends a test email to verify Mailgun integration.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["to"],
              description: "Either provide text/html OR templateKey + data.",
              properties: {
                to: {
                  description: "Recipient email address or array of addresses.",
                  oneOf: [
                    { type: "string", format: "email", example: "admin@company.com" },
                    { type: "array", items: { type: "string", format: "email" }, example: ["admin@company.com", "ops@company.com"] }
                  ]
                },
                subject: {
                  type: "string",
                  nullable: true,
                  description: "Email subject (optional).",
                  example: "Email Test"
                },
                text: {
                  type: "string",
                  nullable: true,
                  description: "Plain text body (optional if html or template is used).",
                  example: "Test email from JoeGreen Panel"
                },
                html: {
                  type: "string",
                  nullable: true,
                  description: "HTML body (optional if text or template is used).",
                  example: "<p>Test email from JoeGreen Panel</p>"
                },
                templateKey: {
                  type: "string",
                  nullable: true,
                  enum: [
                    "orderCreatedCustomerApprover",
                    "orderApprovedCreator",
                    "orderApprovedAdmin",
                    "orderApprovedByAdminCustomerCopy",
                    "orderEditingAllowedByAdmin",
                    "orderUpdated",
                    "orderUpdatedByAdmin",
                    "orderUpdatedByProjectEditor",
                    "orderRejectedByCustomer",
                    "orderRejectedByAdmin",
                    "replacementClaimUnderReview",
                    "replacementClaimCreditReturnReminder",
                    "replacementClaimPhysicalReplacementReminder",
                    "forgotPassword"
                  ],
                  description: "Template key to render email body (optional).",
                  example: "replacementClaimUnderReview"
                },
                data: {
                  type: "object",
                  nullable: true,
                  description: "Template payload data (required when templateKey is provided).",
                  example: { orderCode: "CODEZERO/2026/05/000001", projectName: "Project A" }
                }
              }
            },
            examples: {
              "Text Only": {
                summary: "Plain text email",
                value: {
                  to: "admin@company.com",
                  subject: "Email Test",
                  text: "Test email from JoeGreen Panel"
                }
              },
              "HTML Only": {
                summary: "HTML email",
                value: {
                  to: "admin@company.com",
                  subject: "Email Test (HTML)",
                  html: "<p><strong>JoeGreen</strong> test email</p>"
                }
              },
              "Template Forgot Password": {
                summary: "Template: forgotPassword",
                value: {
                  to: "admin@company.com",
                  subject: "Reset your JoeGreen Panel password",
                  templateKey: "forgotPassword",
                  data: {
                    resetLink: "https://panel.joegreen.com/reset-password?token=exampletoken",
                    ttlMinutes: 60
                  }
                }
              },
              "Template Order Created": {
                summary: "Template: orderCreatedCustomerApprover",
                value: {
                  to: "approver@company.com",
                  subject: "New Order Created",
                  templateKey: "orderCreatedCustomerApprover",
                  data: {
                    assetBaseUrl: "https://api-joe-green-dev.ujiaplikasi.com",
                    titleTag: "New Order Created",
                    preheader: "A new order has been created and is awaiting approval.",
                    badgeText: "New Order Created",
                    heading: "New Order Created",
                    subtitle: "A new order has been created and is awaiting approval.",
                    rows: [
                      { label: "Order Code", value: "CODEZERO/2026/05/000001" },
                      { label: "Customer PO", value: "PO-001" }
                    ],
                    mainMessage: "Please review and approve or reject the order.",
                    buttonText: "OPEN ORDER",
                    buttonUrl: "https://panel.joegreen.com/projects/order-history/1"
                  }
                }
              },
              "Template Replacement Claim Under Review": {
                summary: "Template: replacementClaimUnderReview",
                value: {
                  to: ["creator@company.com", "approver@company.com"],
                  subject: "Replacement Claim Under Review",
                  templateKey: "replacementClaimUnderReview",
                  data: {
                    assetBaseUrl: "https://api-joe-green-dev.ujiaplikasi.com",
                    titleTag: "Replacement Claim Under Review",
                    preheader: "Your replacement claim is currently under review by the Joe Green team.",
                    badgeText: "Replacement Claim Under Review",
                    heading: "Replacement Claim Under Review",
                    subtitle: "Your replacement claim is currently under review by the Joe Green team. Further verification may be required before the claim can be approved or rejected.",
                    rows: [
                      { label: "Replacement ID", value: "-" },
                      { label: "Order ID", value: "CODEZERO/2026/05/000001" },
                      { label: "Customer PO", value: "PO-001" },
                      { label: "Company Name", value: "GUO SHENG CONSTRUCTION PTE LTD" },
                      { label: "Project Name", value: "16 LOYANG DRIVE" },
                      { label: "Project Code", value: "G014/04" },
                      { label: "Replacement Type", value: "Credit" },
                      { label: "Replacement Request Date", value: "30 May 2025" }
                    ],
                    replacementClaimItems: [
                      {
                        itemName: "75mm T Shape Hollow",
                        productCode: "PC0750006002700N00",
                        quantity: "5",
                        claimReason: "-"
                      }
                    ],
                    mainMessage: "Our team may conduct additional verification, including site inspection if necessary, to further assess the claim.",
                    buttonText: "OPEN ORDER",
                    buttonUrl: "https://panel.joegreen.com/projects/order-history/1"
                  }
                }
              },
              "Template Replacement Claim Credit Return Reminder": {
                summary: "Template: replacementClaimCreditReturnReminder",
                value: {
                  to: ["admin@company.com"],
                  subject: "Replacement Claim Credit Return Reminder",
                  templateKey: "replacementClaimCreditReturnReminder",
                  data: {
                    assetBaseUrl: "https://api-joe-green-dev.ujiaplikasi.com",
                    titleTag: "Replacement Claim Credit Return Reminder",
                    preheader: "A replacement claim using credit return has been approved.",
                    badgeText: "Replacement Claim Credit Return Reminder",
                    heading: "Replacement Claim Credit Return Reminder",
                    subtitle: "A replacement claim using credit return, as stated below, has been approved.",
                    rows: [
                      { label: "Replacement ID", value: "RPLC-CODEZERO/2026/05/000004-2" },
                      { label: "Order ID", value: "CODEZERO/2026/05/000001" },
                      { label: "Customer PO", value: "PO-001" },
                      { label: "Company Name", value: "GUO SHENG CONSTRUCTION PTE LTD" },
                      { label: "Project Name", value: "16 LOYANG DRIVE" },
                      { label: "Project Code", value: "G014/04" },
                      { label: "Replacement Type", value: "Credit" },
                      { label: "Replacement Request Date", value: "30 May 2025" }
                    ],
                    replacementClaimItems: [
                      {
                        itemName: "75mm T Shape Hollow",
                        productCode: "PC0750006002700N00",
                        quantity: "5",
                        claimReason: "-",
                        approvedQuantity: "2"
                      }
                    ],
                    mainMessage: "Please proceed with the credit return process.",
                    buttonText: "OPEN ORDER",
                    buttonUrl: "https://panel.joegreen.com/orders/order-list-and-tracking/1"
                  }
                }
              },
              "Template Physical Replacement Preparation Reminder": {
                summary: "Template: replacementClaimPhysicalReplacementReminder",
                value: {
                  to: ["admin@company.com"],
                  subject: "Physical Replacement Preparation Reminder",
                  templateKey: "replacementClaimPhysicalReplacementReminder",
                  data: {
                    assetBaseUrl: "https://api-joe-green-dev.ujiaplikasi.com",
                    titleTag: "Physical Replacement Preparation Reminder",
                    preheader: "A replacement claim using physical replacement has been approved.",
                    badgeText: "Physical Replacement Preparation Reminder",
                    heading: "Physical Replacement Preparation Reminder",
                    subtitle: "A replacement claim using physical replacement, as stated below, has been approved.",
                    rows: [
                      { label: "Replacement ID", value: "RPLC-CODEZERO/2026/05/000004-2" },
                      { label: "Order ID", value: "CODEZERO/2026/05/000001" },
                      { label: "Customer PO", value: "PO-001" },
                      { label: "Company Name", value: "GUO SHENG CONSTRUCTION PTE LTD" },
                      { label: "Project Name", value: "16 LOYANG DRIVE" },
                      { label: "Project Code", value: "G014/04" },
                      { label: "Replacement Type", value: "Physical Replacement" },
                      { label: "Replacement Request Date", value: "30 May 2025" }
                    ],
                    replacementClaimItems: [
                      {
                        itemName: "75mm T Shape Hollow",
                        productCode: "PC0750006002700N00",
                        quantity: "5",
                        claimReason: "-",
                        approvedQuantity: "2"
                      }
                    ],
                    mainMessage: "Please proceed with the necessary preparation and arrangement for the replacement items.",
                    buttonText: "OPEN ORDER",
                    buttonUrl: "https://panel.joegreen.com/orders/order-list-and-tracking/1"
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Email sent successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              description: "Manual test email send response.",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Human-readable success message.",
                  example: "Email sent successfully"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Send result summary.",
                  properties: {
                    to: {
                      oneOf: [
                        { type: "string", example: "admin@company.com" },
                        { type: "array", items: { type: "string" }, example: ["creator@company.com", "approver@company.com"] }
                      ],
                      nullable: false,
                      description: "Final recipient email address or addresses used by the test send."
                    },
                    subject: {
                      type: "string",
                      nullable: false,
                      description: "Final subject used by the test send.",
                      example: "Replacement Claim Under Review"
                    }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await sendTestEmailUseCase.execute(req.body)

    res.status(200).json({
      message: langHelper.t('EmailSentSuccessfully'),
      data: result,
    })
  }

  /**
   * Render order email HTML preview using dummy payload data.
   */
  async handlePreviewOrderTemplate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Email']
      #swagger.summary = 'Preview order email template'
      #swagger.description = 'Renders order email HTML preview using dummy payload data. Available only in non-production environment.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['eventType'] = {
        in: 'query',
        required: true,
        type: 'string',
        nullable: false,
        enum: [
          'ORDER_CREATED',
          'ORDER_APPROVED_CREATOR',
          'ORDER_APPROVED_ADMIN',
          'ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY',
          'ORDER_EDITING_ALLOWED_BY_ADMIN',
          'ORDER_UPDATED',
          'ORDER_UPDATED_BY_ADMIN',
          'ORDER_UPDATED_BY_PROJECT_EDITOR',
          'ORDER_REJECTED_BY_CUSTOMER',
          'ORDER_REJECTED_BY_ADMIN',
          'REPLACEMENT_CLAIM_UNDER_REVIEW',
          'REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER',
          'REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER'
        ],
        description: 'Order email event type to preview.',
        example: 'REPLACEMENT_CLAIM_UNDER_REVIEW'
      }

      #swagger.responses[200] = {
        description: 'Rendered HTML preview',
        content: {
          "text/html": {
            schema: {
              type: 'string',
              nullable: false,
              description: 'Rendered HTML document for browser preview.',
              example: '<!DOCTYPE html><html><body>...</body></html>'
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const dto = validate(PreviewOrderEmailTemplateSchema, req.query)
    const result = await previewOrderEmailTemplateUseCase.execute(dto)

    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.status(200).send(result.html)
  }
}

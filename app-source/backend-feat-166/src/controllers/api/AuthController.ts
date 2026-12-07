import { Request, Response } from 'express'
import ApiController from '../../core/ApiController'
import { langHelper } from '../../helpers/LangHelper'
import { authHelper } from '../../helpers/AuthHelper'
import {
  loginUseCase,
  loginMobileUseCase,
  logoutUseCase,
  getProfileUseCase,
  getMyPermissionsUseCase,
  setContextUseCase,
  forgotPasswordUseCase,
  verifyResetPasswordUseCase,
  resetPasswordUseCase,
} from '../../usecases/auth'
import config from '../../config/AllConfig'

/**
 * AuthController - Authentication endpoints
 */
export default class AuthController extends ApiController {
  /**
   * Login - Authenticate user
   */
  async handleLogin(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Login'
      #swagger.description = 'Authenticate user with email and password. Returns JWT token in response body and sets httpOnly cookie.'

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["email", "password"],
              properties: {
                email: { type: "string", format: "email", example: "admin@example.com" },
                password: { type: "string", example: "Password123!" }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Login successful',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Login successful", description: "Success message" },
                data: {
                  type: "object",
                  properties: {
                    accessToken: { type: "string", example: "eyJhbGciOiJIUzI1NiIs...", description: "JWT Access Token" },
                    expiresIn: { type: "integer", example: 86400, description: "Seconds until token expires" },
                    user: {
                      type: "object",
                      description: "User information",
                      properties: {
                        id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-user12345678", description: "User ID" },
                        email: { type: "string", format: "email", example: "admin@example.com", description: "User Email" },
                        fullName: { type: "string", example: "Admin User", description: "Full Name" },
                        RoleId: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-role12345678", description: "Role ID" },
                        roleName: { type: "string", example: "Admin", description: "Role Name" }
                      }
                    },
                    context: {
                      type: "object",
                      description: "Authentication context",
                      properties: {
                        projectContextRequired: { type: "boolean", example: false, description: "If true, user must select a project via set-context endpoint" }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await loginUseCase.execute(req.body)

    // Set httpOnly cookie
    res.cookie('accessToken', result.accessToken, {
      httpOnly: true,
      secure: config.env.IS_PRODUCTION,
      sameSite: 'strict',
      maxAge: authHelper.getTokenExpiryMs(),
    })

    res.json({
      message: langHelper.t('LoginSuccessful'),
      data: result,
    })
  }

  /**
   * Mobile Login - Authenticate user without cookie
   */
  async handleMobileLogin(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Mobile login'
      #swagger.description = 'Authenticate user for mobile app and return JWT token in response body only (no cookie).'

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["email", "password"],
              properties: {
                email: {
                  type: "string",
                  format: "email",
                  nullable: false,
                  description: "Account email used for authentication.",
                  example: "warehouse@joegreen.com"
                },
                password: {
                  type: "string",
                  nullable: false,
                  description: "Account password.",
                  example: "Password123!"
                }
              }
            },
            examples: {
              "Valid Mobile Login": {
                summary: "Successful login payload",
                description: "Internal or external account that has at least one stock movement permission (stock_in or stock_out).",
                value: {
                  email: "warehouse@joegreen.com",
                  password: "Password123!"
                }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Mobile login successful',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: {
                  type: "string",
                  nullable: false,
                  description: "Success message.",
                  example: "Login successful"
                },
                data: {
                  type: "object",
                  nullable: false,
                  description: "Mobile authentication payload.",
                  properties: {
                    accessToken: {
                      type: "string",
                      nullable: false,
                      description: "JWT access token. Send via Authorization: Bearer <token>.",
                      example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    },
                    expiresIn: {
                      type: "integer",
                      nullable: false,
                      description: "Access token expiry in seconds.",
                      example: 604800
                    },
                    user: {
                      type: "object",
                      nullable: false,
                      description: "Authenticated user profile summary.",
                      properties: {
                        id: {
                          type: "string",
                          format: "uuid",
                          nullable: false,
                          description: "Account ID.",
                          example: "01942b3a-1234-7def-8abc-user12345678"
                        },
                        email: {
                          type: "string",
                          format: "email",
                          nullable: false,
                          description: "Account email.",
                          example: "warehouse@joegreen.com"
                        },
                        fullName: {
                          type: "string",
                          nullable: false,
                          description: "Account full name.",
                          example: "Warehouse Staff"
                        },
                        RoleId: {
                          type: "string",
                          format: "uuid",
                          nullable: false,
                          description: "Assigned role ID.",
                          example: "01942b3a-1234-7def-8abc-role12345678"
                        },
                        roleName: {
                          type: "string",
                          nullable: false,
                          description: "Assigned role name.",
                          example: "Warehouse"
                        }
                      }
                    }
                  }
                }
              }
            },
            examples: {
              "Success": {
                summary: "Login successful response",
                value: {
                  message: "Login successful",
                  data: {
                    accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                    expiresIn: 604800,
                    user: {
                      id: "01942b3a-1234-7def-8abc-user12345678",
                      email: "warehouse@joegreen.com",
                      fullName: "Warehouse Staff",
                      RoleId: "01942b3a-1234-7def-8abc-role12345678",
                      roleName: "Warehouse"
                    }
                  }
                }
              }
            }
          }
        }
      }

      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await loginMobileUseCase.execute(req.body)

    res.json({
      message: langHelper.t('LoginSuccessful'),
      data: result,
    })
  }

  /**
   * Forgot Password - Send reset link
   */
  async handleForgotPassword(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Forgot password'
      #swagger.description = 'Send a reset password link to the user email. Always returns 200 to prevent email enumeration.'

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["email"],
              properties: {
                email: { type: "string", format: "email", description: "User email address", example: "user@example.com" }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Reset email request accepted',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "If the email exists, a reset link has been sent", description: "Success message" }
              }
            }
          }
        }
      }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    await forgotPasswordUseCase.execute(req.body)

    res.json({
      message: langHelper.t('PasswordResetEmailSent'),
    })
  }

  /**
   * Verify Reset Password Token
   */
  async handleVerifyResetPassword(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Verify reset password token'
      #swagger.description = 'Validate reset token. Returns valid=true when token exists; returns 400 if invalid or expired.'

      #swagger.parameters['token'] = {
        in: 'query',
        required: true,
        type: 'string',
        description: 'Reset token from email (raw token)',
        example: 'c0d1f9b2d6f54a9d8d3c1f4e0b7a6c9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d'
      }

      #swagger.responses[200] = {
        description: 'Token is valid',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  properties: {
                    valid: { type: "boolean", example: true, description: "Token validity flag" }
                  }
                }
              }
            }
          }
        }
      }
      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const result = await verifyResetPasswordUseCase.execute(req.query)
    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Reset Password
   */
  async handleResetPassword(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Reset password'
      #swagger.description = 'Reset password using a valid token from email.'

      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["token", "newPassword", "confirmPassword"],
              properties: {
                token: { type: "string", description: "Reset token from email", example: "c0d1f9b2d6f54a9d8d3c1f4e0b7a6c9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d" },
                newPassword: { type: "string", description: "New password (min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char)", example: "NewPass1!" },
                confirmPassword: { type: "string", description: "Password confirmation (must match newPassword)", example: "NewPass1!" }
              }
            }
          }
        }
      }

      #swagger.responses[200] = {
        description: 'Password reset successful',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Password has been reset successfully", description: "Success message" }
              }
            }
          }
        }
      }
      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    await resetPasswordUseCase.execute(req.body)
    res.json({
      message: langHelper.t('PasswordResetSuccessful'),
    })
  }

  /**
   * Logout - Clear session
   */
  async handleLogout(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Logout'
      #swagger.description = 'Logout user. Clears cookie and invalidates session cache.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'Logout successful',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Logout successful", description: "Success message" }
              }
            }
          }
        }
      }

      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { userActive } = res.locals

    // Invalidate session cache + user's permissions/me cache
    await logoutUseCase.execute(userActive.id)

    // Clear cookie
    res.clearCookie('accessToken')

    res.json({
      message: langHelper.t('LogoutSuccessful'),
    })
  }

  /**
   * Get Profile - Current user info
   */
  async handleGetProfile(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Get current user profile'
      #swagger.description = 'Returns profile of the currently logged in user including Role and Customer data if applicable.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.responses[200] = {
        description: 'Profile retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                data: {
                  type: "object",
                  properties: {
                    id: { type: "string", description: "User ID" },
                    email: { type: "string", example: "user@example.com", description: "User Email" },
                    fullName: { type: "string", example: "John Doe", description: "Full Name" },
                    status: { type: "string", enum: ["ACTIVE", "INACTIVE"], example: "ACTIVE", description: "Status" },
                    Role: {
                      type: "object",
                      description: "Role details",
                      properties: {
                        id: { type: "string", description: "Role ID" },
                        name: { type: "string", example: "Admin", description: "Role Name" }
                      }
                    },
                    Customer: {
                      type: "object",
                      nullable: true,
                      description: "Customer details (if customer user)",
                      properties: {
                        id: { type: "string", description: "Customer ID" },
                        registrationNumber: { type: "string", example: "CUST-0001", description: "Customer No. / system customer identity" },
                        company: { type: "string", example: "PT Acme Corp", description: "Company Name" },
                        name: { type: "string", example: "Budi Santoso", description: "PIC Name" },
                        phone: { type: "string", example: "+6281", description: "Phone Number", nullable: true }
                      }
                    },
                    projects: {
                      type: "array",
                      description: "Assigned projects",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-project1", description: "Project ID" },
                          code: { type: "string", example: "PRJ-2024-001", description: "Project Code" },
                          name: { type: "string", example: "Project Alpha", description: "Project Name" },
                          bsoStatus: { type: "string", enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status used by FE as a UX guard" }
                        }
                      }
                    },
                    activeProject: {
                      type: "object",
                      nullable: true,
                      description: "Currently active project context",
                      properties: {
                        id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-project1", description: "Project ID" },
                        code: { type: "string", example: "PRJ-2024-001", description: "Project Code" },
                        name: { type: "string", example: "Project Alpha", description: "Project Name" },
                        bsoStatus: { type: "string", enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status used by FE as a UX guard" },
                        siteAddress: { type: "string", example: "Jl. Sudirman No. 1, Jakarta", description: "Site Address", nullable: true },
                        postalCode: { type: "string", example: "12345", description: "Postal Code", nullable: true },
                        shipToContact: { type: "string", example: "JABIR SECURITY 8621 8560 / RAY 8491 0154", description: "BC/project ship-to contact used as the DELIVERY shippingName source.", nullable: true },
                        selfCollectionMode: {
                          type: "string",
                          enum: ["NONE", "ACCESSORY_ONLY", "PANEL_ONLY", "BOTH"],
                          example: "BOTH",
                          description: "Self-collection capability summary derived from allowed products in the active project"
                        }
                      }
                    },
                    projectContextRequired: { 
                      type: "boolean", 
                      example: false, 
                      description: "If true, user must select a project via set-context endpoint before accessing project-specific resources" 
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
    const { userActive } = res.locals
    const result = await getProfileUseCase.execute(userActive.id)

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Get current user permissions
   */
  async handleGetMyPermissions(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Get current user permissions'
      #swagger.description = 'Returns lightweight effective permissions for the currently authenticated user based on assigned role. Supports flat, tree, or both views. This endpoint intentionally excludes per-permission description and implies fields.'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.parameters['view'] = {
        in: 'query',
        required: false,
        type: 'string',
        enum: ['flat', 'tree', 'both'],
        default: 'flat',
        description: 'Permission response shape. flat=permission code list, tree=hierarchical menu nodes, both=flat+tree.',
        example: 'both'
      }

      #swagger.responses[200] = {
        description: 'Current user permissions retrieved successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", description: "Success message", example: "Data retrieved successfully" },
                data: {
                  type: "object",
                  description: "Effective permission payload for current user",
                  properties: {
                    roleType: {
                      type: "string",
                      enum: ["INTERNAL", "EXTERNAL"],
                      description: "Role type of current user",
                      example: "INTERNAL"
                    },
                    permissionsFlat: {
                      type: "array",
                      nullable: true,
                      description: "Permission codes for fast FE checks. Null when view=tree.",
                      items: {
                        type: "string",
                        description: "Permission code",
                        example: "order.order.update_own"
                      }
                    },
                    permissionsTree: {
                      type: "array",
                      nullable: true,
                      description: "Permission tree for menu/rendering. Null when view=flat.",
                      items: {
                        type: "object",
                        description: "Tree node",
                        properties: {
                          key: { type: "string", description: "Stable node key for FE rendering/state", example: "order.order_management" },
                          label: { type: "string", description: "Node label", example: "Order" },
                          children: {
                            type: "array",
                            nullable: true,
                            description: "Nested child nodes. Null/omitted when no nested node exists.",
                            items: {
                              type: "object",
                              description: "Child tree node",
                              properties: {
                                key: { type: "string", description: "Stable node key", example: "order.order_management" },
                                label: { type: "string", description: "Node label", example: "Order Management" },
                                children: { type: "array", nullable: true, description: "Nested child nodes" },
                                permissions: { type: "array", nullable: true, description: "Permission leaves under node" }
                              }
                            }
                          },
                          permissions: {
                            type: "array",
                            nullable: true,
                            description: "Permission leaves under this node. Null/omitted when node only has children.",
                            items: {
                              type: "object",
                              properties: {
                                id: { type: "string", format: "uuid", description: "Permission ID", example: "7d9ae4b9-0406-56d6-b457-cc6f5a9e3f8e" },
                                code: { type: "string", description: "Permission code", example: "order.order.read" },
                                label: { type: "string", description: "Permission display label", example: "Read Order" }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              },
              examples: {
                "Flat View": {
                  summary: "view=flat",
                  value: {
                    message: "Data retrieved successfully",
                    data: {
                      roleType: "INTERNAL",
                      permissionsFlat: [
                        "order.order.read",
                        "order.order.update_own",
                        "master_data.truck.read"
                      ]
                    }
                  }
                },
                "Tree View": {
                  summary: "view=tree",
                  value: {
                    message: "Data retrieved successfully",
                    data: {
                      roleType: "INTERNAL",
                      permissionsTree: [
                        {
                          key: "order",
                          label: "Order",
                          children: [
                            {
                              key: "order.order_management",
                              label: "Order Management",
                              permissions: [
                                {
                                  id: "7d9ae4b9-0406-56d6-b457-cc6f5a9e3f8e",
                                  code: "order.order.read",
                                  label: "Read Order"
                                },
                                {
                                  id: "36326747-d0c5-5e84-ae95-8b2ea7f5b404",
                                  code: "order.order.update_own",
                                  label: "Update Order"
                                }
                              ]
                            }
                          ]
                        }
                      ]
                    }
                  }
                },
                "Both View": {
                  summary: "view=both",
                  value: {
                    message: "Data retrieved successfully",
                    data: {
                      roleType: "INTERNAL",
                      permissionsFlat: [
                        "order.order.read",
                        "order.order.update_own"
                      ],
                      permissionsTree: [
                        {
                          key: "order",
                          label: "Order",
                          children: [
                            {
                              key: "order.order_management",
                              label: "Order Management",
                              permissions: [
                                {
                                  id: "7d9ae4b9-0406-56d6-b457-cc6f5a9e3f8e",
                                  code: "order.order.read",
                                  label: "Read Order"
                                }
                              ]
                            }
                          ]
                        }
                      ]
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
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { userActive } = res.locals
    const result = await getMyPermissionsUseCase.execute(userActive.id, req.query)

    res.json({
      message: langHelper.t('DataRetrievedSuccessfully'),
      data: result,
    })
  }

  /**
   * Set Context - Select active project for customer users
   */
  async handleSetContext(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'Set active project context'
      #swagger.description = 'Set active project for customer users. Must be called after login for multi-project customers.'
      #swagger.security = [{ bearerAuth: [] }]
 
      #swagger.requestBody = {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["ProjectId"],
              properties: {
                ProjectId: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-project1", description: "Project ID to Select" }
              }
            }
          }
        }
      }
 
      #swagger.responses[200] = {
        description: 'Context set successfully',
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                message: { type: "string", example: "Context set successfully", description: "Success message" },
                data: {
                  type: "object",
                  properties: {
                    activeProject: {
                      type: "object",
                      description: "Active Project Info",
                      properties: {
                        id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-project1", description: "Project ID" },
                        code: { type: "string", example: "PRJ-001", description: "Project Code" },
                        name: { type: "string", example: "Project One", description: "Project Name" },
                        bsoStatus: { type: "string", enum: ["IN_PROGRESS", "COMPLETED"], example: "IN_PROGRESS", description: "Canonical EO BSO business status used by FE as a UX guard" }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
 
      #swagger.responses[400] = { $ref: '#/components/responses/400' }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
      #swagger.responses[500] = { $ref: '#/components/responses/500' }
    */
    const { userActive } = res.locals
    const result = await setContextUseCase.execute(userActive.id, req.body)

    res.json({
      message: langHelper.t('ContextSetSuccessfully'),
      data: result,
    })
  }
}

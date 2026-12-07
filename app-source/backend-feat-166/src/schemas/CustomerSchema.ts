/**
 * Customer Schemas - Zod validation for Customer entity (Company)
 */
import { z } from '../helpers/ZodHelper'
import {
    customerRegistrationNumberField,
    listQueryFields,
    statusField,
    deletedScopeField,
} from './CommonSchema'
import { CUSTOMER, STATUS } from '../constants/AppConstants'

// Create Customer (company entity, not user)
export const CreateCustomerSchema = z.object({
    // Registration number (manual input, required)
    registrationNumber: customerRegistrationNumberField,
    // Company info
    company: z.string().min(1).max(150),
    name: z.string().min(1).max(120),  // PIC name
    email: z.email().max(CUSTOMER.FIELD_MAX_LENGTH.EMAIL),
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).default(STATUS.ACTIVE),
    phone: z.string().max(CUSTOMER.FIELD_MAX_LENGTH.PHONE).optional(),
    postalCode: z.string().max(CUSTOMER.FIELD_MAX_LENGTH.POSTAL_CODE).optional(),
    fullAddress: z.string().max(500).optional(),
    otherDetails: z.string().optional(),
})

export type CreateCustomerDto = z.infer<typeof CreateCustomerSchema>

// Update Customer
export const UpdateCustomerSchema = z.object({
    registrationNumber: customerRegistrationNumberField.optional(),
    businessRegistrationNumber: z.string().max(CUSTOMER.FIELD_MAX_LENGTH.BUSINESS_REGISTRATION_NUMBER).nullable().optional(),
    company: z.string().min(1).max(150).optional(),
    name: z.string().min(1).max(120).optional(),
    email: z.email().max(CUSTOMER.FIELD_MAX_LENGTH.EMAIL).optional(),
    status: statusField,
    phone: z.string().max(CUSTOMER.FIELD_MAX_LENGTH.PHONE).nullable().optional(),
    postalCode: z.string().max(CUSTOMER.FIELD_MAX_LENGTH.POSTAL_CODE).nullable().optional(),
    fullAddress: z.string().max(500).nullable().optional(),
    otherDetails: z.string().nullable().optional(),
})

export type UpdateCustomerDto = z.infer<typeof UpdateCustomerSchema>

// List Customers Query
export const ListCustomersQuerySchema = listQueryFields.extend({
    status: statusField,
    deletedScope: deletedScopeField,
})

export type ListCustomersQueryDto = z.infer<typeof ListCustomersQuerySchema>

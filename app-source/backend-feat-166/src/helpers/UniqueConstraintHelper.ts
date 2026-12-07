import { langHelper } from './LangHelper'

const UNIQUE_CONSTRAINT_MESSAGE_KEYS: Record<string, string> = {
    idx_truck_size_maxload_unique: 'TruckConfigAlreadyExists',
    idx_customer_registration_unique: 'RegistrationNumberAlreadyExists',
    idx_project_code_unique: 'ProjectCodeAlreadyExists',
}

export const getUniqueConstraintMessage = (indexName?: string | null): string | null => {
    if (!indexName) return null
    const key = UNIQUE_CONSTRAINT_MESSAGE_KEYS[indexName]
    if (!key) return null
    return langHelper.t(key)
}

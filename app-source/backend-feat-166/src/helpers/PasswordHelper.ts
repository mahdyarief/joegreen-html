import bcrypt from 'bcrypt'
import { BCRYPT_SALT_ROUNDS } from '../constants/AppConstants'

/**
 * Password Helper
 * Centralized bcrypt operations for DRY principle
 */
export const passwordHelper = {
    /**
     * Hash password using bcrypt
     * @param plainPassword - Plain text password
     * @returns Hashed password (60 chars)
     */
    async hash(plainPassword: string): Promise<string> {
        return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS)
    },

    /**
     * Verify password against hash
     * @param plainPassword - Plain text password to verify
     * @param hashedPassword - Stored bcrypt hash
     * @returns true if password matches
     */
    async verify(plainPassword: string, hashedPassword: string): Promise<boolean> {
        return bcrypt.compare(plainPassword, hashedPassword)
    },
}

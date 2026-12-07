export type ForgotPasswordEmailData = {
    resetLink: string
    ttlMinutes: number
}

type EmailTemplateDefinition<T> = {
    subject: (data: T) => string
    templatePath: string
}

export const authTemplates: {
    forgotPassword: EmailTemplateDefinition<ForgotPasswordEmailData>
} = {
    forgotPassword: {
        subject: () => 'Reset your JoeGreen Panel password',
        templatePath: 'views/emails/auth/forgot-password.ejs',
    },
}

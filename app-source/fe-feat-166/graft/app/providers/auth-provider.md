# app/providers/auth-provider.tsx

- User · type · L11-L15 — type User = V1AuthLoginPost200ResponseDataUser & { avatar: string; permissions: string[]; permissionType: V1AuthPermissionsMeGet200ResponseDataRoleTypeEnum; };
- SignInData · interface · L16-L19 — interface SignInData
- CallbackAuth · type · L21-L25 — type CallbackAuth = { status: "success" | "error"; message: string; context?: V1AuthLoginPost200ResponseDataContext; };
- AuthContextType · interface · L26-L35 — interface AuthContextType
- getUser · function · L39-L46 — function getUser()
- AuthProvider · function · L48-L131 — function AuthProvider({ children }: { children: React.ReactNode })
- signin · function · L71-L110 — signin = ( payload: SignInData, callback: (payload: CallbackAuth) => void, )
- signout · function · L112-L120 — signout = (callback: (payload: CallbackAuth) => void)
- useAuth · function · L135-L135 — useAuth = ()

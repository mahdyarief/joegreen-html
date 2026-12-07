interface TApiError {
  isApiError: boolean
  num: number
  message: string
  code?: string
  details?: unknown
  errors?: Array<{ path: string; message: string }>
}

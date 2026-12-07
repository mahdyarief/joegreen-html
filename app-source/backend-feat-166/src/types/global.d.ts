export declare global {
  var DB_PRIMARY: TDB
}

declare global {
  namespace Express {
    interface Request {
      id: string
    }
  }
}

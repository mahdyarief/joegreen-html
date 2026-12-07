export const getCreateOrderErrorMessage = (error: {
  message: string;
  response?: { data?: unknown };
}) => {
  const data = error.response?.data;
  if (data && typeof data === "object") {
    if ("errors" in data && Array.isArray(data.errors)) {
      const messages = data.errors.flatMap((issue: unknown) =>
        issue && typeof issue === "object" && "message" in issue && typeof issue.message === "string"
          ? [issue.message] : [],
      );
      if (messages.length) return [...new Set(messages)].join("; ");
    }
    if ("message" in data && typeof data.message === "string") return data.message;
  }
  return error.message || "Failed to create order";
};

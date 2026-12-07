import { useEffect, useRef } from "react";

interface UseQRScannerOptions {
  onScan: (value: string) => void | Promise<void>;
  timeout?: number;
}

export function QRScanner({ onScan, timeout = 300 }: UseQRScannerOptions) {
  const bufferRef = useRef("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        const finalValue = bufferRef.current;

        if (finalValue.length > 0) {
          onScan(finalValue);
        }

        bufferRef.current = "";
        return;
      }

      if (e.key.length === 1) {
        bufferRef.current += e.key;
      }

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        bufferRef.current = "";
      }, timeout);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [onScan, timeout]);

  return null;
}

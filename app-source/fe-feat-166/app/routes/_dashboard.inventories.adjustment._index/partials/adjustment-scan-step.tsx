import { Scanner } from "@yudiel/react-qr-scanner";
import { Form, Input } from "antd";
import { QRScanner } from "~/lib/qr-scanner";

type Props = {
  isScanning: boolean;
  onSearchScan: (value: string) => void;
};

type BundleQR = {
  type: "bundle";
  code: string;
};

function parseQR<T extends Record<string, string>>(input: string): Partial<T> {
  const idx = input.indexOf("?");
  if (idx === -1) return {};

  return Object.fromEntries(
    new URLSearchParams(input.slice(idx + 1)),
  ) as Partial<T>;
}

const AdjustmentScanStep = ({ isScanning, onSearchScan }: Props) => {
  return (
    <>
      <QRScanner
        onScan={(result) => {
          const resultParse = parseQR<BundleQR>(result);
          if (!resultParse.code) return;
          onSearchScan(resultParse.code);
        }}
      />
      <div className="mb-4 space-y-4">
        <Form.Item name="scanInput">
          <Input.Search
            placeholder="QR Scan (enter source bundle ID like BATCH-A001)"
            onSearch={(value) => {
              onSearchScan(value.trim());
            }}
            enterButton="Scan"
            size="middle"
            loading={isScanning}
          />
        </Form.Item>
        <div className="mx-auto max-w-[250px] overflow-hidden rounded-lg">
          <Scanner
            paused={isScanning}
            allowMultiple={false}
            scanDelay={2000}
            onScan={(result) => {
              const scannedQRCode = result[0]?.rawValue;
              if (!scannedQRCode) return;
              onSearchScan(scannedQRCode);
            }}
            constraints={{
              facingMode: "environment",
              aspectRatio: 1,
              width: { ideal: 400 },
              height: { ideal: 400 },
            }}
          />
        </div>
      </div>
    </>
  );
};

export default AdjustmentScanStep;

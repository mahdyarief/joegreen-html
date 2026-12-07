import { InputNumber, type InputNumberProps } from "antd";

type Props = Omit<InputNumberProps<string>, "value" | "defaultValue" | "onChange" | "onInput" | "parser" | "formatter" | "stringMode"> & {
  value: number | null;
  onChange: (value: number | null) => void;
};

const isWholeNumber = (text: string) => /^\d+$/.test(text) && Number.isSafeInteger(Number(text));
const formatDraft: NonNullable<InputNumberProps<string>["formatter"]> = (value, { userTyping, input }) =>
  userTyping ? input : value ?? "";

/** Invalidate the previous number even when InputNumber cannot parse the current draft. */
export default function PlanningIntegerInput({ value, onChange, ...props }: Props) {
  return <InputNumber<string> {...props} stringMode inputMode="numeric"
    value={value == null ? null : String(value)}
    parser={(text = "") => text === "" || isWholeNumber(text) ? text : "NaN"}
    formatter={formatDraft}
    onInput={(text) => { if (text !== "" && !isWholeNumber(text)) onChange(null); }}
    onChange={(text) => onChange(text != null && isWholeNumber(text) ? Number(text) : null)} />;
}

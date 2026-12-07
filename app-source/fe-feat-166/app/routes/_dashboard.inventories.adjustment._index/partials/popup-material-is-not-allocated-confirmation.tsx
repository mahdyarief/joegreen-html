import { Modal } from "antd";

const PopupMaterialIsNotAllocatedConfirmation = ({
  open,
  onClose,
  onConfirm,
  confirmLoading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  confirmLoading: boolean;
}) => {
  return (
    <Modal
      style={{ maxWidth: 480 }}
      title="WARNING"
      centered
      open={open}
      onCancel={onClose}
      onOk={onConfirm}
      confirmLoading={confirmLoading}
      okText="PROCEED"
      cancelText="REVIEW AGAIN"
      okButtonProps={{
        block: true,
        shape: "round",
        variant: "solid",
        color: "default",
        style: { marginLeft: 0 },
      }}
      cancelButtonProps={{ block: true, shape: "round" }}
      styles={{ footer: { display: "flex", gap: 16 } }}
    >
      <div className="flex items-center justify-center gap-6 flex-col">
        <img
          src="/material-is-not-allocated.png"
          alt="Material is not allocated"
          className="w-[122px] h-[122px]"
        />
        <p className="text-neutral-80 text-base text-center px-4">
          Some remaining <strong>material is not allocated</strong>. This
          remaining will be automatically recorded as <strong>crushing</strong>.{" "}
          <br />
          Do you want to proceed ?
        </p>
      </div>
    </Modal>
  );
};

export default PopupMaterialIsNotAllocatedConfirmation;

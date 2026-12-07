import { Modal } from "antd";

const PopupUnderloadConfirmation = ({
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
    <>
      <Modal
        style={{ maxWidth: 480 }}
        title="UNDERLOAD CONFIRMATION"
        centered
        open={open}
        onCancel={onClose}
        onOk={onConfirm}
        confirmLoading={confirmLoading}
        okText="Proceed Anyway"
        cancelText="Cancel"
        okButtonProps={{ block: true, variant: "solid", color: "default" }}
        cancelButtonProps={{ block: true }}
        styles={{ footer: { display: "flex", gap: 12 } }}
      >
        <div className="flex items-center justify-center gap-3 flex-col">
          <img
            src="/truck-capacity-warning.png"
            alt="Underload Warning"
            className="w-[130px] h-[130px]"
          />
          <p className="text-neutral-90 text-subtitle-1 text-center">
            The total weight of your order is below the recommended minimum for
            the selected truck capacity. Additional charges may be applied.
          </p>
          <p className="text-neutral-90 text-subtitle-1 text-center">
            Do you wish to proceed?
          </p>
        </div>
      </Modal>
    </>
  );
};

export default PopupUnderloadConfirmation;

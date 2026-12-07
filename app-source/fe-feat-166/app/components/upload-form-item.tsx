import { App, Button, Form, Upload, type FormItemProps } from "antd";
import type { RcFile, UploadFile, UploadProps } from "antd/es/upload";
import { useEffect, useRef } from "react";
import FolderOpenIcon from "~/assets/folder-open-icon";
import TrashIcon from "~/assets/trash-icon";
import { formatBytes } from "~/lib/utils";

const UploadFormItem = ({
  formItemProps,
  uploadProps = undefined,
  maxSize = Infinity,
}: {
  formItemProps: FormItemProps & {
    placeholder?: string;
    listName?: FormItemProps["name"];
  };
  uploadProps?: UploadProps;
  maxSize?: number;
}) => {
  const { message } = App.useApp();
  const form = Form.useFormInstance();
  const files = Form.useWatch<UploadFile[]>(
    formItemProps?.listName ?? formItemProps.name,
    form,
  );
  const { label, placeholder, ...restFormItemProps } = formItemProps;

  // Track object URLs to revoke them later
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const filesWithPreview = files?.map((file) => {
    let url = file.response?.data?.url || file.url;
    if (!url && file.originFileObj) {
      url = URL.createObjectURL(file.originFileObj);
      objectUrlsRef.current.add(url);
    }
    return {
      ...file,
      url,
    };
  });

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });
      objectUrlsRef.current.clear();
    };
  }, []);

  return (
    <>
      <Form.Item
        valuePropName="fileList"
        getValueFromEvent={({
          file,
          fileList,
        }: {
          file: RcFile;
          fileList: RcFile[];
        }) => {
          let isValid = true;

          if (uploadProps?.accept) {
            if (!uploadProps.accept.includes(file.type)) {
              message.error(`File type can only be ${uploadProps?.accept}`);
              isValid = false;
            }
          }
          if (isValid && maxSize) {
            const checkMaxSize = file.size < maxSize;
            if (!checkMaxSize) {
              message.error(
                `File size should not exceed ${formatBytes(maxSize)}`,
              );
              isValid = false;
            }
          }
          if (isValid) {
            return fileList;
          }
          return files;
        }}
        style={{ marginBottom: 0 }}
        {...restFormItemProps}
      >
        <Upload
          beforeUpload={() => false}
          style={{ width: "100%" }}
          showUploadList={false}
          multiple={false}
          maxCount={1}
          {...uploadProps}
        >
          <div className="bg-filled px-4.5 py-2 rounded-lg w-full flex items-center justify-between gap-1 border h-[79px]">
            <div>
              <div className="font-extrabold text-subtitle-1 text-neutral-90">
                {label}
              </div>
              <div className="text-neutral-40 text-subtitle-2 font-medium">
                {placeholder}
              </div>
            </div>
            <Button size="middle" type="primary">
              Upload File
            </Button>
          </div>
        </Upload>
      </Form.Item>
      {filesWithPreview?.length > 0 ? (
        <div className="py-5 space-y-2">
          {filesWithPreview?.map((file) => {
            return (
              <div
                key={file.uid}
                className="flex justify-between items-center gap-4 p-2 rounded-lg border"
              >
                <div className="flex gap-3 items-center min-w-0">
                  <div className="rounded-sm bg-filled border size-10 overflow-hidden shrink-0 flex items-center justify-center">
                    <FolderOpenIcon className="size-6 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-subtitle-2 text-neutral-90 truncate">
                      {file.name || file.url}
                    </p>
                    {file.size && (
                      <p className="text-body-2 text-neutral-50">
                        {formatBytes(file.size || 0)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-3 items-center">
                  {file.url && (
                    <Button
                      type="text"
                      size="small"
                      icon={<FolderOpenIcon className="size-4 text-primary!" />}
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      disabled={false}
                      style={{ height: 20, width: 20 }}
                    />
                  )}
                  <Button
                    size="small"
                    type="text"
                    disabled={uploadProps?.disabled}
                    icon={<TrashIcon className="size-4" />}
                    style={{ height: 20, width: 20 }}
                    onClick={() => {
                      // Revoke object URL if it exists and was created by us
                      if (file.url && !file.response?.data?.url) {
                        URL.revokeObjectURL(file.url);
                        objectUrlsRef.current.delete(file.url);
                      }

                      const newFiles = files.filter(
                        (item) => item.uid !== file.uid,
                      );
                      form.setFieldValue(formItemProps.name, newFiles);
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
};

export default UploadFormItem;

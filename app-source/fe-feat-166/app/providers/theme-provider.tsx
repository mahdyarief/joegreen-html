import { App, ConfigProvider } from "antd";
import { createStyles } from "antd-style";
import React from "react";
import CloseCircleBoldIcon from "~/assets/close-circle-bold-icon";

const useModalStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    modal: css`
      .${prefixCls}-content {
        padding: 0;
        border-radius: 16px;
        overflow: hidden;
        background-color: transparent;
        .${prefixCls}-close {
          top: 14px;
          right: 24px;
          width: 25px;
          height: 24px;
        }
        .${prefixCls}-header {
          padding: 16px 36px;
          letter-spacing: 0.05em;
          margin-bottom: 0;
        }
        .${prefixCls}-body {
          padding: 24px;
          background-color: #fff;
        }
        .${prefixCls}-footer {
          margin-top: 0;
          padding: 24px 20px;
        }
      }
    `,
  };
});
const useSegmentedStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    segmented: css`
      font-weight: 500;
      width: 100%;
      .${prefixCls}-item-label {
        padding-inline: 20px;
      }
    `,
  };
});
const useDatepickerStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    datepicker: css`
      font-weight: 500;
      &.${prefixCls}-filled {
        border-color: var(--color-border);
      }
    `,
  };
});
const useCheckboxStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    checkbox: css`
      .${prefixCls}-inner {
        box-shadow:
          0px 1px 1px rgba(0, 0, 0, 0.1),
          0px 0px 0px 1px rgba(70, 79, 96, 0.16),
          0px 2px 5px rgba(89, 96, 120, 0.1);
      }
    `,
  };
});

const useInputStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    input: css`
      font-weight: 500;
      .${prefixCls}-prefix {
        margin-inline-end: 0px;
      }
      &:has(.${prefixCls}-prefix) input {
        padding-left: 16px !important;
      }
      &.${prefixCls}-filled {
        border-color: var(--color-border);
      }
    `,
  };
});
const useTableStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    table: css`
      font-weight: 500;
      border-radius: 12px;
      border: 1px solid var(--color-border);
      overflow: hidden;
      tbody {
        vertical-align: top;
      }
      tbody tr {
        &:nth-child(odd) {
          background-color: var(--color-neutral-10);
        }
      }
      tbody td {
        border-bottom: none !important;
      }
      .${prefixCls}-thead {
        .${prefixCls}-selection-column {
          .joe-green-checkbox-checked .joe-green-checkbox-inner {
            background-color: white !important;
            :after {
              border-color: var(--color-primary);
            }
          }
        }
      }

      .${prefixCls}-column-sorters {
        &:hover {
          .${prefixCls}-column-sorter {
            color: rgba(255, 255, 255, 0.45);
          }
        }
        justify-content: start;
        .${prefixCls}-column-title {
          flex: unset;
        }

        .${prefixCls}-column-sorter-up.active,
          .${prefixCls}-column-sorter-down.active {
          color: #fff;
        }
      }
      .${prefixCls}-pagination {
        border-top: 1px solid var(--color-border);
      }
    `,
  };
});
const usePaginationStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    pagination: css`
      justify-content: start;
      align-items: center;
      padding: 20px 20px !important;
      margin: 0 !important;
      font-weight: 500;
      font-size: 12px;
      .${prefixCls}-total-text {
        flex: 1;
        order: 1;
        color: var(--color-gray-500);
      }
      .${prefixCls}-prev, .${prefixCls}-next, .${prefixCls}-simple-pager {
        order: 3;
        color: var(--color-gray-500);
      }
      .${prefixCls}-prev, .${prefixCls}-next {
        border: 1px solid var(--color-border);
        background-color: #fff;
        &.${prefixCls}-disabled {
          background-color: #fcf7f9;
        }
      }
      .${prefixCls}-simple-pager {
        margin-inline-end: 16px !important;
        .${prefixCls}-slash {
          margin-inline-end: 5px;
          margin-inline-start: 5px;
        }
        input {
          padding: 0 !important;
          width: auto !important;
        }
      }
      .${prefixCls}-options {
        order: 2;
        color: var(--color-gray-500);
        .${prefixCls}-options-size-changer {
          height: 20px !important;
          .joe-green-select-arrow {
            font-size: 10px;
            inset-inline-end: 24px;
            color: var(--color-gray-500);
          }
        }
        .${prefixCls}-options-size-changer > div {
          padding-left: 2px;
          color: var(--color-gray-500);
          .joe-green-select-selection-item {
            font-size: 12px;
            font-weight: 500;
          }
        }
        &:has(.${prefixCls}-options-size-changer)::before {
          content: "Rows per page:";
          color: var(--color-gray-500);
          margin-inline-end: 4px;
        }
      }
    `,
  };
});
const useSelectStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    select: css`
      font-weight: 500;
      &.${prefixCls}-filled {
        .${prefixCls}-selector {
          border: var(--joe-green-line-width) var(--joe-green-line-type)
            var(--color-border);
        }
      }
      .${prefixCls}-arrow {
        color: var(--joe-green-color-text-placeholder);
      }
    `,
    popup: css`
      .${prefixCls}-item-option-disabled {
        color: rgba(0, 0, 0, 0.5);
      }
    `,
  };
});
const useMenuStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    menu: css`
      font-weight: 600;
      .${prefixCls}-item {
        margin-left: 0;
        margin-right: 0;
        border-top-left-radius: 0;
        border-bottom-left-radius: 0;
      }
      .${prefixCls}-submenu {
        .${prefixCls}-submenu-arrow {
          inset-inline-end: 32px;
        }
        .${prefixCls}-item {
          line-height: normal;
        }
        .${prefixCls}-title-content {
          white-space: wrap;
        }
      }
      .${prefixCls}-item-selected::after {
        display: none;
      }
      &:not(.${prefixCls}-inline-collapsed) .customer-complaint-menu-item,
      &:not(.${prefixCls}-inline-collapsed) .legacy-stock-menu-item,
      &:not(.${prefixCls}-inline-collapsed) .legacy-qr-menu-item {
        height: auto;
        min-height: 52px;
        padding-block: 10px;
        .${prefixCls}-title-content {
          overflow: visible;
          white-space: normal;
          line-height: 21px;
        }
      }
      .${prefixCls}-item-selected::before {
        content: "";
        position: absolute;
        left: 0;
        width: 6px;
        height: 100%;
        border-left: 6px solid #39b249;
        border-top-right-radius: 10px;
        border-bottom-right-radius: 10px;
      }
    `,
  };
});
const useButtonStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    button: css`
      font-weight: 500;
      &.${prefixCls}-lg {
        font-weight: 800;
      }
      .${prefixCls}-icon {
        display: flex;
      }
      &.${prefixCls}-variant-outlined {
        border: 1px solid var(--color-border);
      }
    `,
  };
});
const useFormItemStyle = createStyles(({ css }, prefixCls: string) => {
  return {
    form: css`
      .${prefixCls}-item {
        position: relative;
        .${prefixCls}-item-label {
          z-index: 2;
          padding-left: 18px;
          padding-top: 12px;
          padding-bottom: 0;
          position: absolute;
          label {
            height: auto;
            font-weight: 700;
          }
        }
        :has(.${prefixCls}-item-label) {
          .${prefixCls}-item-control-input {
            input,
            textarea {
              padding-top: 43px;
            }
          }
          .${prefixCls}-item-control-input {
            .joe-green-input-affix-wrapper {
              padding-top: 43px !important;
            }
            .joe-green-select-selection-placeholder,
            .joe-green-select-selection-item {
              line-height: unset;
              padding-top: 43px;
              padding-bottom: 12px;
            }
            .joe-green-select-arrow {
              top: 70%;
            }
            .joe-green-select-multiple
              .joe-green-select-selection-overflow-item {
              height: fit-content !important;
              align-self: flex-start !important;
            }

            .joe-green-select-multiple .joe-green-select-selection-item {
              background: transparent !important;
              top: 35px !important;
              padding-block: 2px !important;
              display: inline-flex !important;
              height: fit-content !important;
            }
            .joe-green-select-multiple
              .joe-green-select-selection-item-content {
              background: var(--color-neutral-20, #f0f0f0);
              padding: 4px 18px 4px 8px;
              border-radius: 6px;
              display: inline-flex;
              align-items: center;
              height: fit-content !important;
            }
            .joe-green-select-multiple .joe-green-select-selection-item-remove {
              margin-left: -18px;
              padding-top: 2px;
            }

            /* Firefox */
            @-moz-document url-prefix() {
              .joe-green-select-multiple .joe-green-select-selector {
                min-height: unset !important;
                height: auto !important;
                display: flex;
                align-items: center;
              }

              .joe-green-select-multiple
                .joe-green-select-selection-search-input {
                height: 0 !important;
                line-height: 1 !important;
              }
              .joe-green-select-multiple .joe-green-select-selection-search {
                display: flex;
                align-items: center;
              }
            }
          }
        }

        .${prefixCls}-item-control-input {
          .joe-green-switch {
            margin-left: 18px;
            margin-top: 24px;
          }
          .joe-green-input-affix-wrapper {
            padding-inline: var(--joe-green-input-padding-inline) !important;
            padding-block: var(--joe-green-input-padding-block-lg) !important;
            input {
              padding: 0;
            }
          }
        }

        .${prefixCls}-item-control-input .joe-green-input-affix-wrapper {
          padding-left: 0;
          padding-top: 0;
          padding-bottom: 0;
          padding-right: 18px;
        }
      }
    `,
  };
});

const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const { getPrefixCls } = React.useContext(ConfigProvider.ConfigContext);
  const formPrefixCls = getPrefixCls("", "joe-green-form");
  const formStyle = useFormItemStyle(formPrefixCls);
  const btnPrefixCls = getPrefixCls("", "joe-green-btn");
  const btnStyle = useButtonStyle(btnPrefixCls);
  const menuPrefixCls = getPrefixCls("", "joe-green-menu");
  const menuStyle = useMenuStyle(menuPrefixCls);
  const inputPrefixCls = getPrefixCls("", "joe-green-input");
  const inputStyle = useInputStyle(inputPrefixCls);
  const datepickerPrefixCls = getPrefixCls("", "joe-green-picker");
  const datepickerStyle = useDatepickerStyle(datepickerPrefixCls);
  const selectPrefixCls = getPrefixCls("", "joe-green-select");
  const selectStyle = useSelectStyle(selectPrefixCls);
  const tablePrefixCls = getPrefixCls("", "joe-green-table");
  const tableStyle = useTableStyle(tablePrefixCls);
  const paginationPrefixCls = getPrefixCls("", "joe-green-pagination");
  const paginationStyle = usePaginationStyle(paginationPrefixCls);
  const checkboxPrefixCls = getPrefixCls("", "joe-green-checkbox");
  const checkboxStyle = useCheckboxStyle(checkboxPrefixCls);
  const modalPrefixCls = getPrefixCls("", "joe-green-modal");
  const modalStyle = useModalStyle(modalPrefixCls);
  const segmentedPrefixCls = getPrefixCls("", "joe-green-segmented");
  const segmentedStyle = useSegmentedStyle(segmentedPrefixCls);
  return (
    <ConfigProvider
      prefixCls="joe-green"
      iconPrefixCls="joe-greenicon"
      button={{
        className: btnStyle.styles.button,
      }}
      menu={{
        className: menuStyle.styles.menu,
      }}
      input={{
        className: inputStyle.styles.input,
      }}
      datePicker={{
        className: datepickerStyle.styles.datepicker,
      }}
      select={{
        className: selectStyle.styles.select,
        classNames: { popup: { root: selectStyle.styles.popup } },
      }}
      table={{
        className: tableStyle.styles.table,
      }}
      pagination={{
        showSizeChanger: {
          variant: "borderless",
          size: "small",
          options: [
            {
              label: "10",
              value: 10,
            },
            {
              label: "20",
              value: 20,
            },
            {
              label: "50",
              value: 50,
            },
            {
              label: "100",
              value: 100,
            },
          ],
        },
        className: paginationStyle.styles.pagination,
      }}
      checkbox={{
        className: checkboxStyle.styles.checkbox,
      }}
      form={{
        className: formStyle.styles.form,
        requiredMark: (labelNode, info) => {
          return (
            <>
              {labelNode}
              {info.required ? (
                <span className="text-red-500 ml-1">*</span>
              ) : null}
            </>
          );
        },
      }}
      modal={{
        className: modalStyle.styles.modal,
        closeIcon: <CloseCircleBoldIcon className="text-white/75" />,
      }}
      segmented={{
        className: segmentedStyle.styles.segmented,
      }}
      theme={{
        cssVar: {
          prefix: "joe-green",
        },
        hashed: false,
        token: {
          colorPrimary: "#3AB049",
          colorBorder: "#D3D3D9",
          colorTextPlaceholder: "#B4B4BC",
          borderRadiusSM: 6,
          borderRadius: 8,
          colorTextLabel: "#2D2F39",
          fontFamily: "DM Sans Variable",
          colorLink: "#3bb047",
          colorFillTertiary: "#F8F8F8",
          controlHeightSM: 32,
          controlHeight: 56,
          controlHeightLG: 79,
          colorBgSolid: "#27273E",
          colorTextDisabled: "#0c0c26",
        },
        components: {
          Layout: {
            bodyBg: "#FBFBFB",
            siderBg: "#27273E",
            headerHeight: 76,
            headerBg: "#fff",
          },
          Menu: {
            fontSize: 16,
            fontWeightStrong: 600,
            itemColor: "#92939D",
            itemHoverColor: "#39B249",
            itemBg: "#27273E",
            darkItemBg: "#27273E",
            subMenuItemBg: "transparent",
            darkSubMenuItemBg: "transparent",
            itemSelectedBg: "transparent",
            darkItemSelectedBg: "transparent",
            itemSelectedColor: "#39B249",
            darkItemSelectedColor: "#39B249",
            subMenuItemSelectedColor: "#92939D",
            itemPaddingInline: 36,
            iconMarginInlineEnd: 16,
            activeBarWidth: 6,
            itemHeight: 52,
            itemActiveBg: "transparent",
            collapsedIconSize: 24,
          },
          Breadcrumb: {
            linkColor: "#777682",
            separatorMargin: 12,
            paddingXXS: 0,
            linkHoverColor: "#39B249",
            lastItemColor: "#39B249",
            colorBgTextHover: "transparent",
          },
          Modal: {
            titleColor: "#fff",
            headerBg: "#3AB049",
            footerBg: "#FAFAFA",
            padding: 0,
            fontSizeHeading5: 16,
          },
          Tooltip: {
            controlHeight: 32,
          },
          Table: {
            headerBg: "#39B249",
            headerColor: "#fff",
            bodySortBg: "transparent",
            headerSplitColor: "transparent",
            headerSortHoverBg: "rgba(57,178,73,0.9)",
            headerSortActiveBg: "rgba(57,178,73,0.9)",
            footerBg: "#fff",
            cellPaddingBlock: 12,
            cellPaddingInline: 12,
            colorIcon: "rgba(255,255,255,0.5)",
            colorText: "#27273E",
            fontSize: 14,
            rowSelectedBg: "transparent",
            rowSelectedHoverBg: "transparent",
            rowHoverBg: "transparent",
            lineHeight: "20px" as unknown as number,
            colorTextDisabled: "#5F5F70",
          },
          Form: {
            labelFontSize: 18,
            labelHeight: "auto",
            inlineItemMarginBottom: 28,
            itemMarginBottom: 36,
          },
          DatePicker: {
            cellWidth: 36,
            cellHeight: 24,
            paddingSM: 18,
            fontSize: 16,
            colorTextPlaceholder: "#2D2F39",
            textHeight: 56,
            colorTextDisabled: "rgba(0,0,0,0.25)",
          },
          Checkbox: {
            controlInteractiveSize: 16,
            borderRadiusSM: 4,
            paddingXS: 16,
            fontSize: 16,
          },
          Input: {
            fontSize: 16,
            paddingInline: 18,
            paddingInlineLG: 18,
            paddingBlockLG: 12,
          },
          InputNumber: {
            fontSize: 16,
            paddingInline: 18,
            paddingInlineLG: 18,
            paddingBlockLG: 12,
          },
          Select: {
            paddingSM: 19,
            fontSize: 16,
            colorTextPlaceholder: "#2D2F39",
          },
          Button: {
            fontSize: 16,
            controlHeightSM: 32,
            controlHeight: 52,
            controlHeightLG: 67,
            fontSizeLG: 18,
            fontWeightStrong: 800,
            paddingInline: 24,
            paddingInlineLG: 24,
            borderRadiusSM: 4,
            borderRadius: 8,
            borderRadiusLG: 8,
            boxShadow: "none",
            primaryShadow: "none",
            colorBgContainerDisabled: "#D3D3D9",
          },
          Pagination: {
            itemSize: 24,
            controlHeight: 24,
          },
          Segmented: {
            trackBg: "#F8F8F8",
            trackPadding: 4,
            controlHeight: 52,
            fontSize: 16,
            itemColor: "#909090",
            colorText: "#171C26",
            borderRadius: 12,
            borderRadiusSM: 8,
            boxShadowTertiary: "4px 2px 8px rgba(0, 0, 0, 0.08)",
          },
          Tree: {
            fontSize: 18,
            controlInteractiveSize: 24,
          },
        },
      }}
    >
      <App notification={{ placement: "bottom" }}>{children}</App>
    </ConfigProvider>
  );
};

export default ThemeProvider;

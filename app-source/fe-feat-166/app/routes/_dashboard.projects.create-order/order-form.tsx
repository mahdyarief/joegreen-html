import { useQuery } from "@tanstack/react-query";
import { App, ConfigProvider, Form, Switch } from "antd";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import BoxIcon from "~/assets/box-icon";
import EyeIcon from "~/assets/eye-icon";
import ShopAddIcon from "~/assets/shop-add-icon";
import TruckIcon from "~/assets/truck-icon";
import Card from "~/components/card";
import { queries } from "~/queries";
import {
  getEffectiveTruckCount,
  normalizeCreateOrderInformation,
  resetOrderFulfillmentInformation,
  ORDER_FORM_LIMITS,
} from "~/lib/order-creation";
import type { SavedPanelLengths } from "~/lib/order-panel-length";
import type { InformationFields } from "~/routes/_dashboard.projects.create-order/1-information-step";
import InformationStep from "~/routes/_dashboard.projects.create-order/1-information-step";
import SelectProductStep, {
  type ProductFields,
} from "~/routes/_dashboard.projects.create-order/2-product-step";
import SelectAccessoriesStep, {
  type AccessoriesFields,
} from "~/routes/_dashboard.projects.create-order/3-accessories-step";
import ReviewOrderStep, {
  type ShippingAddressFields,
} from "~/routes/_dashboard.projects.create-order/4-review-step";
import CreateOrderSteps from "~/routes/_dashboard.projects.create-order/create-order-steps";

type StepKey =
  | "information"
  | "select-product"
  | "select-accessories"
  | "review";

type Step = {
  key: StepKey;
  title: string;
  description: string;
  icon: ReactNode;
};

export type SelfCollectionMode =
  | "NONE"
  | "ACCESSORY_ONLY"
  | "PANEL_ONLY"
  | "BOTH";

interface FormData {
  information?: InformationFields;
  product: ProductFields;
  accessories: AccessoriesFields;
  shippingAddress: ShippingAddressFields;
}

export interface SubmittedFormData extends FormData {
  information: InformationFields;
}

const SelfCollectionSwitch = ({ checked, disabled, onChange }: {
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean, currentInformation: InformationFields) => void;
}) => {
  const form = Form.useFormInstance<InformationFields>();
  return (
    <Switch
      disabled={disabled}
      checked={checked}
      style={{ margin: 0, padding: 0 }}
      onChange={(nextChecked) => onChange(nextChecked, form.getFieldsValue(true))}
    />
  );
};

const getInitialSelfCollection = (initialValues?: Partial<FormData>) =>
  initialValues?.information?.selfCollection ?? false;

const EMPTY_PRODUCT_FIELDS = (): ProductFields => ({
  items: [],
  totalWeight: 0,
});

const EMPTY_ACCESSORIES_FIELDS = (): AccessoriesFields => ({
  items: [],
  totalWeight: 0,
});

const EMPTY_SHIPPING_ADDRESS_FIELDS = (): ShippingAddressFields => ({
  shippingName: "",
  shippingCompany: "",
  shippingProjectName: "",
  shippingPhone: "",
  shippingAddress: "",
  postalCode: "",
  shippingOtherDetails: "",
});

const createInitialInformation = (
  initialValues?: Partial<FormData>,
): InformationFields | undefined => initialValues?.information;

const createInformationValues = (
  values: Omit<InformationFields, "selfCollection">,
  selfCollection: boolean,
  isEdit: boolean,
): InformationFields => {
  const information = { ...values, selfCollection };
  return isEdit ? information : normalizeCreateOrderInformation(information);
};

const BASE_STEPS: readonly Step[] = [
  {
    key: "information",
    title: "Information",
    description: "Project Information",
    icon: <TruckIcon className="size-4" />,
  },
  {
    key: "select-product",
    title: "Product",
    description: "Browse Product You Want",
    icon: <ShopAddIcon className="size-4" />,
  },
  {
    key: "select-accessories",
    title: "Accessories",
    description: "Choose Accessories",
    icon: <BoxIcon className="size-4" />,
  },
  {
    key: "review",
    title: "Review",
    description: "Review Order",
    icon: <EyeIcon className="size-4" />,
  },
];

const getSelfCollectionCapabilities = (mode: SelfCollectionMode) => ({
  enabled: mode !== "NONE",
  allowPanel: mode === "PANEL_ONLY" || mode === "BOTH",
  allowAccessory: mode === "ACCESSORY_ONLY" || mode === "BOTH",
});

const getSteps = ({
  selfCollection,
  allowPanel,
  allowAccessory,
}: {
  selfCollection: boolean;
  allowPanel: boolean;
  allowAccessory: boolean;
}): Step[] =>
  BASE_STEPS.filter((step) => {
    if (!selfCollection) {
      return true;
    }

    if (step.key === "select-product") {
      return allowPanel;
    }

    if (step.key === "select-accessories") {
      return allowAccessory;
    }

    return true;
  });

const getStepIndex = (steps: Step[], stepKey: StepKey) =>
  steps.findIndex((step) => step.key === stepKey);

// Keep the wizard on a valid step when conditional steps are added or removed.
const getSafeStepKey = (steps: Step[], stepKey: StepKey): StepKey => {
  if (steps.some((step) => step.key === stepKey)) {
    return stepKey;
  }

  const baseIndex = BASE_STEPS.findIndex((step) => step.key === stepKey);
  const nextStep = BASE_STEPS.slice(baseIndex + 1).find((step) =>
    steps.some((currentStep) => currentStep.key === step.key),
  );

  if (nextStep) {
    return nextStep.key;
  }

  const previousStep = [...BASE_STEPS]
    .slice(0, Math.max(baseIndex, 0))
    .reverse()
    .find((step) => steps.some((currentStep) => currentStep.key === step.key));

  return previousStep?.key ?? steps[0]?.key ?? "information";
};

const getAdjacentStepKey = (
  steps: Step[],
  stepKey: StepKey,
  offset: -1 | 1,
) => {
  const currentIndex = getStepIndex(steps, getSafeStepKey(steps, stepKey));

  return steps[currentIndex + offset]?.key;
};

const getSelfCollectionDescription = (mode: SelfCollectionMode): ReactNode => {
  switch (mode) {
    case "ACCESSORY_ONLY":
      return (
        <>
          Pick up your order yourself. This project supports self collection for{" "}
          <strong>accessories only</strong>.
        </>
      );
    case "PANEL_ONLY":
      return (
        <>
          Pick up your order yourself. This project supports self collection for{" "}
          <strong>panels only</strong>.
        </>
      );
    case "BOTH":
      return (
        <>
          Pick up your order yourself. This project supports self collection for{" "}
          <strong>panels and accessories</strong>.
        </>
      );
    case "NONE":
    default:
      return "Self collection is currently unavailable for the active project.";
  }
};

const isLastSelectionStep = (steps: Step[], stepKey: StepKey) => {
  if (stepKey === "select-accessories") {
    return true;
  }

  return (
    stepKey === "select-product" &&
    !steps.some((step) => step.key === "select-accessories")
  );
};

const OrderForm = ({
  isSubmitting = false,
  onSubmit,
  initialValues = undefined,
  availableProductsProjectId,
  informationBefore,
  informationNextDisabled = false,
  informationNextLoading = false,
  shippingDefaults,
  selfCollectionMode: selfCollectionModeOverride,
  resetKey,
  informationContext,
  useProfileShippingDefaults = true,
  canEditBcRelevantFields,
  canEditTruckFields,
  savedTotalWeightKg,
  customerPoSuffix,
  customerPoNumber,
  fulfillmentReadOnly = false,
}: {
  isSubmitting: boolean;
  onSubmit: (values: SubmittedFormData) => void;
  initialValues?: Partial<FormData>;
  availableProductsProjectId?: string | null;
  informationBefore?: ReactNode;
  informationNextDisabled?: boolean;
  informationNextLoading?: boolean;
  shippingDefaults?: ShippingAddressFields;
  selfCollectionMode?: SelfCollectionMode;
  resetKey?: string | number;
  informationContext?: Pick<InformationFields, "CustomerId" | "ProjectId">;
  useProfileShippingDefaults?: boolean;
  canEditBcRelevantFields?: boolean;
  canEditTruckFields?: boolean;
  savedTotalWeightKg?: number;
  customerPoSuffix?: string | null;
  customerPoNumber?: string | null;
  fulfillmentReadOnly?: boolean;
}) => {
  const { notification } = App.useApp();
  const isEdit = Boolean(initialValues?.information);
  const bcFieldsReadOnly = isEdit && canEditBcRelevantFields !== true;
  const truckFieldsReadOnly = isEdit && canEditTruckFields === false;
  const preserveSavedWeights = bcFieldsReadOnly && truckFieldsReadOnly;
  // Anchor the legacy exception to the saved order, never wizard drafts or new rows.
  const savedPanelLengths = useMemo<SavedPanelLengths>(() => {
    const lengths = new Map<string, Set<number>>();
    if (!isEdit) return lengths;
    for (const item of initialValues?.product?.items ?? []) {
      if (item.length == null) continue;
      const productLengths = lengths.get(item.id) ?? new Set<number>();
      productLengths.add(item.length);
      lengths.set(item.id, productLengths);
    }
    return lengths;
  }, [initialValues, isEdit]);
  const [currentStepKey, setCurrentStepKey] = useState<StepKey>("information");
  const queryProfile = useQuery(queries.users.profile());
  const [selfCollection, setSelfCollection] = useState(() =>
    getInitialSelfCollection(initialValues),
  );
  const [information, setInformation] = useState<InformationFields | undefined>(
    () => createInitialInformation(initialValues),
  );
  const effectiveTruckCount = getEffectiveTruckCount(
    information?.numberOfTrucks,
    information?.orderCreationMode,
    isEdit,
  );
  const repeatLoadCount = !isEdit && !selfCollection && information?.orderCreationMode === "REPEAT"
    ? information.numberOfTrucks : undefined;
  const [product, setProduct] = useState<ProductFields>(
    () => initialValues?.product ?? EMPTY_PRODUCT_FIELDS(),
  );
  const [accessories, setAccessories] = useState<AccessoriesFields>(
    () => initialValues?.accessories ?? EMPTY_ACCESSORIES_FIELDS(),
  );
  const [shippingAddress, setShippingAddress] = useState<ShippingAddressFields>(
    () => initialValues?.shippingAddress ?? EMPTY_SHIPPING_ADDRESS_FIELDS(),
  );
  const selfCollectionMode: SelfCollectionMode =
    selfCollectionModeOverride ??
    queryProfile.data?.activeProject?.selfCollectionMode ??
    (selfCollection ? "BOTH" : "NONE");
  const projectIdForAvailableProducts =
    availableProductsProjectId ?? queryProfile.data?.activeProject?.id;
  const selfCollectionCapabilities = useMemo(
    () => getSelfCollectionCapabilities(selfCollectionMode),
    [selfCollectionMode],
  );
  const shouldShowSelfCollection =
    selfCollectionCapabilities.enabled || selfCollection;

  const steps = useMemo(
    () =>
      getSteps({
        selfCollection,
        allowPanel: selfCollectionCapabilities.allowPanel,
        allowAccessory: selfCollectionCapabilities.allowAccessory,
      }),
    [
      selfCollection,
      selfCollectionCapabilities.allowAccessory,
      selfCollectionCapabilities.allowPanel,
    ],
  );
  const safeCurrentStepKey = useMemo(
    () => getSafeStepKey(steps, currentStepKey),
    [steps, currentStepKey],
  );
  const currentIndex = useMemo(
    () => getStepIndex(steps, safeCurrentStepKey),
    [steps, safeCurrentStepKey],
  );

  const goToStep = useCallback(
    (stepKey: StepKey) => {
      setCurrentStepKey(getSafeStepKey(steps, stepKey));
    },
    [steps],
  );

  const goNext = useCallback(() => {
    const nextStepKey = getAdjacentStepKey(steps, safeCurrentStepKey, 1);

    if (nextStepKey) {
      goToStep(nextStepKey);
    }
  }, [goToStep, safeCurrentStepKey, steps]);

  const goPrev = useCallback(() => {
    const previousStepKey = getAdjacentStepKey(steps, safeCurrentStepKey, -1);

    if (previousStepKey) {
      goToStep(previousStepKey);
    }
  }, [goToStep, safeCurrentStepKey, steps]);

  const handleSelfCollectionChange = useCallback(
    (checked: boolean, currentInformation: InformationFields) => {
      if (bcFieldsReadOnly || fulfillmentReadOnly) return;
      if (checked && !selfCollectionCapabilities.enabled) {
        notification.info({
          message: "Self Collection Unavailable",
          description:
            "The active project does not support self collection yet.",
        });
        return;
      }

      setSelfCollection(checked);
      setProduct(EMPTY_PRODUCT_FIELDS());
      setAccessories(EMPTY_ACCESSORIES_FIELDS());
      setInformation(resetOrderFulfillmentInformation(currentInformation, checked, isEdit));
    },
    [bcFieldsReadOnly, fulfillmentReadOnly, isEdit, notification, selfCollectionCapabilities.enabled],
  );

  const onFormFinish = useCallback(
    (values: unknown, stepKey: StepKey) => {
      const selectedProducts =
        stepKey === "select-product" && !preserveSavedWeights
          ? ((values as ProductFields).items ?? [])
          : (product.items ?? []);
      const selectedAccessories =
        stepKey === "select-accessories" && !preserveSavedWeights
          ? ((values as AccessoriesFields).items ?? [])
          : (accessories.items ?? []);

      if (
        stepKey !== "information" &&
        selectedProducts.length + selectedAccessories.length > ORDER_FORM_LIMITS.itemRows
      ) {
        notification.error({
          message: "Item Limit Exceeded",
          description: "An order can contain at most 50 panel and accessory rows combined.",
        });
        return;
      }

      if (isLastSelectionStep(steps, stepKey) || stepKey === "review") {
        if (selectedAccessories.length === 0 && selectedProducts.length === 0) {
          notification.error({
            message: "Selection Required",
            description:
              "Please add at least one Panel or Accessory to continue.",
          });
          return;
        }
      }

      if (stepKey === "review") {
        if (!information) {
          return;
        }

        const nextShippingAddress = values as ShippingAddressFields;
        const submittedInformation: InformationFields = {
          ...information,
          selfCollection,
          orderCreationMode:
            selfCollection || isEdit ? "COMBINE" : information.orderCreationMode,
        };

        setShippingAddress(nextShippingAddress);
        onSubmit({
          information: submittedInformation,
          product,
          accessories,
          shippingAddress: nextShippingAddress,
        });

        return;
      }

      switch (stepKey) {
        case "information":
          {
            const nextInformation = createInformationValues(
              values as Omit<InformationFields, "selfCollection">,
              selfCollection,
              isEdit,
            );
            if (
              isEdit &&
              (!nextInformation.deliveryStartDate?.isValid() ||
                !nextInformation.deliveryEndDate?.isValid())
            ) {
              notification.error({
                message: "Delivery dates are unavailable",
                description: "Enter valid start and end dates before continuing.",
              });
              return;
            }
            setInformation(nextInformation);
          }
          break;
        case "select-product":
          if (!preserveSavedWeights) setProduct(values as ProductFields);
          break;
        case "select-accessories":
          if (!preserveSavedWeights) setAccessories(values as AccessoriesFields);
          break;
        default:
          break;
      }
      goNext();
    },
    [
      accessories,
      preserveSavedWeights,
      goNext,
      information,
      isEdit,
      notification,
      onSubmit,
      product,
      selfCollection,
      steps,
    ],
  );

  useEffect(() => {
    if (currentStepKey !== safeCurrentStepKey) {
      goToStep(currentStepKey);
    }
  }, [currentStepKey, goToStep, safeCurrentStepKey]);

  useEffect(() => {
    setSelfCollection(getInitialSelfCollection(initialValues));
    setInformation(createInitialInformation(initialValues));
    setProduct(initialValues?.product ?? EMPTY_PRODUCT_FIELDS());
    setAccessories(initialValues?.accessories ?? EMPTY_ACCESSORIES_FIELDS());
    setShippingAddress(
      initialValues?.shippingAddress ?? EMPTY_SHIPPING_ADDRESS_FIELDS(),
    );
  }, [initialValues]);

  useEffect(() => {
    if (resetKey === undefined) {
      return;
    }

    setCurrentStepKey("information");
    setSelfCollection(getInitialSelfCollection(initialValues));
    setInformation(createInitialInformation(initialValues));
    setProduct(initialValues?.product ?? EMPTY_PRODUCT_FIELDS());
    setAccessories(initialValues?.accessories ?? EMPTY_ACCESSORIES_FIELDS());
    setShippingAddress(
      initialValues?.shippingAddress ?? EMPTY_SHIPPING_ADDRESS_FIELDS(),
    );
  }, [resetKey]);

  useEffect(() => {
    if (shippingDefaults && !initialValues) {
      setShippingAddress(shippingDefaults);
      return;
    }

    if (useProfileShippingDefaults && queryProfile.data && !initialValues) {
      setShippingAddress({
        shippingName: queryProfile.data?.activeProject?.shipToContact ?? "",
        shippingCompany: queryProfile.data?.Customer?.company ?? "",
        shippingProjectName: queryProfile.data?.activeProject?.name ?? "",
        shippingPhone: queryProfile.data?.Customer?.phone ?? "",
        shippingAddress: queryProfile.data?.activeProject?.siteAddress ?? "",
        postalCode: queryProfile.data?.activeProject?.postalCode ?? "",
        shippingOtherDetails: "",
      });
    }
  }, [
    queryProfile.data,
    initialValues,
    shippingDefaults,
    useProfileShippingDefaults,
  ]);

  const selfCollectionSection = shouldShowSelfCollection ? (
    <ConfigProvider theme={{ token: { controlHeight: 20 } }}>
      <Card
        className="py-4"
        title={
          <div>
            <div className="inline-flex items-center gap-4">
              <span className="text-heading-4 font-bold text-[#1B1C22]">
                Self Collection
              </span>
              <SelfCollectionSwitch
                disabled={bcFieldsReadOnly || fulfillmentReadOnly}
                checked={selfCollection}
                onChange={handleSelfCollectionChange}
              />
            </div>
          </div>
        }
      >
        <p className="text-body-1 text-[#909090] -mt-6">
          {getSelfCollectionDescription(selfCollectionMode)}
        </p>
      </Card>
    </ConfigProvider>
  ) : null;

  return (
    <div className="section py-6 flex-1">
      <Form.Provider
        onFormFinish={(name, { values, forms }) => {
          // Date controls may unmount during config refetches. Retain their latest draft values.
          const submittedValues = isEdit && name === "information"
            ? forms[name].getFieldsValue(true)
            : values;
          onFormFinish(submittedValues, name as StepKey);
        }}
      >
        <div className="space-y-8">
          <CreateOrderSteps currentIndex={currentIndex} items={steps} />

          {safeCurrentStepKey === "information" && (
            <InformationStep
              key={resetKey}
              informationContext={informationContext}
              initialValues={information}
              selfCollection={selfCollection}
              isEdit={isEdit}
              bcFieldsReadOnly={bcFieldsReadOnly}
              truckFieldsReadOnly={truckFieldsReadOnly}
              customerPoSuffix={customerPoSuffix}
              customerPoNumber={customerPoNumber}
              nextDisabled={informationNextDisabled}
              nextLoading={informationNextLoading}
              beforeFields={
                <>
                  {informationBefore}
                  {selfCollectionSection}
                </>
              }
            />
          )}
          {safeCurrentStepKey === "select-product" && (
            <SelectProductStep
              repeatLoadCount={repeatLoadCount}
              savedPanelLengths={savedPanelLengths}
              readOnly={bcFieldsReadOnly}
              preserveSavedWeights={preserveSavedWeights}
              onBackClick={(values) => {
                if (!preserveSavedWeights) setProduct(values);
                goPrev();
              }}
              initialValues={product}
              truck={{
                maxLoadTon: Number(information?.truckMaxLoadTon) || 0,
                belowToleranceTon:
                  Number(information?.truckBelowToleranceTon) || 0,
                aboveToleranceTon:
                  Number(information?.truckAboveToleranceTon) || 0,
                truckCount: effectiveTruckCount,
              }}
              totalAccessoryWeight={accessories.totalWeight ?? 0}
              totalAccessoryItemCount={accessories.items.length}
              selfCollection={selfCollection}
              projectId={projectIdForAvailableProducts}
            />
          )}
          {safeCurrentStepKey === "select-accessories" && (
            <SelectAccessoriesStep
              repeatLoadCount={repeatLoadCount}
              readOnly={bcFieldsReadOnly}
              preserveSavedWeights={preserveSavedWeights}
              onBackClick={(values) => {
                if (!preserveSavedWeights) setAccessories(values);
                goPrev();
              }}
              initialValues={accessories}
              truck={{
                maxLoadTon: Number(information?.truckMaxLoadTon) || 0,
                belowToleranceTon:
                  Number(information?.truckBelowToleranceTon) || 0,
                aboveToleranceTon:
                  Number(information?.truckAboveToleranceTon) || 0,
                truckCount: effectiveTruckCount,
              }}
              totalPanelWeight={product.totalWeight ?? 0}
              totalPanelItemCount={product.items.length}
              selfCollection={selfCollection}
              projectId={projectIdForAvailableProducts}
            />
          )}
          {safeCurrentStepKey === "review" && information && (
            <ReviewOrderStep
              onBackClick={(values) => {
                setShippingAddress(values);
                goPrev();
              }}
              information={{ ...information, selfCollection }}
              accessories={accessories}
              product={product}
              isSubmitting={isSubmitting}
              initialValues={shippingAddress}
              isEdit={isEdit}
              truckFieldsReadOnly={truckFieldsReadOnly}
              savedTotalWeightKg={savedTotalWeightKg}
              customerPoSuffix={customerPoSuffix}
              customerPoNumber={customerPoNumber}
            />
          )}
        </div>
      </Form.Provider>
    </div>
  );
};

export default OrderForm;

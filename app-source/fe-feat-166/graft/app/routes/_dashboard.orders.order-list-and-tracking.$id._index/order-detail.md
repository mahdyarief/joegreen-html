# app/routes/_dashboard.orders.order-list-and-tracking.$id._index/order-detail.tsx

- OrderDetailItem · type · L26-L26 — type OrderDetailItem = V1OrdersIdGet200ResponseDataItemsInner;
- OrderDetailDataType · type · L28-L30 — type OrderDetailDataType = Omit<V1OrdersIdGet200ResponseData, "Items"> & { Items?: OrderDetailItem[]; };
- OrderDetailLabelValue · function · L32-L51 — OrderDetailLabelValue = ({ label, value, icon, }: { label: string; value?: React.ReactNode; icon: JSX.Element; })
- OrderDetailData · function · L53-L187 — OrderDetailData = ({ order }: { order?: OrderDetailDataType })
- ShippingAddress · function · L189-L233 — ShippingAddress = ({ name, company, businessRegistrationNumber, project, address, otherDetails, postalCode, deliveryDatePlan, }: { name?: string; company?: string; businessRegistrationNumber?: string | null; project?: string; address?: string; otherDetails?: string; postalCode?: string; deliveryDatePlan?: string; })
- PanelList · function · L235-L297 — PanelList = ({ items = [] }: { items?: OrderDetailItem[] })
- render · method · L255-L272 — render(value, record)
- AccessoryList · function · L299-L361 — AccessoryList = ({ items = [] }: { items?: OrderDetailItem[] })
- render · method · L319-L336 — render(value, record)
- OrderDetail · function · L363-L467 — OrderDetail = ({ data, isBcConfirmProcessing = false, }: { data?: OrderDetailDataType; isBcConfirmProcessing?: boolean; })

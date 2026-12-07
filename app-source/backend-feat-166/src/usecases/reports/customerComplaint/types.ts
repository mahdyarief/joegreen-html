import {
    CustomerComplaintStatusType,
    OrderReplacementClaimReasonCodeType,
    ProductMasterCategoryType,
} from '../../../constants/AppConstants'

export interface CustomerComplaintSummary {
    totalComplaints: number
    statusCounts: { underReview: number; approved: number; rejected: number; cancelled: number }
    reasonDistribution: Array<{
        reasonCode: OrderReplacementClaimReasonCodeType
        label: string
        count: number
        percentage: number
    }>
}

export interface CustomerComplaintTrendPeriod {
    period: string
    complaintsReceived: number
    approvedReplacementClaims: number
}

export interface CustomerComplaintProduct {
    ProductMasterId: string
    ItemId: string | null
    category: ProductMasterCategoryType
    productName: string
    productCode: string | null
    uom: string | null
}

export interface CustomerComplaintTopProduct extends CustomerComplaintProduct {
    rank: number
    productKey: string
    totalQuantity: number
    complaintCount: number
}

export interface CustomerComplaintDetail extends CustomerComplaintProduct {
    id: string
    replacementClaimId: string
    OrderId: string
    orderCode: string
    replacementCode: string | null
    createdAt: string
    CustomerId: string | null
    customerCompany: string | null
    ProjectId: string | null
    projectName: string | null
    reasonCode: OrderReplacementClaimReasonCodeType
    reasonLabel: string
    quantity: number
    status: CustomerComplaintStatusType
}

export interface CustomerComplaintDetails {
    count: number
    records: CustomerComplaintDetail[]
    page: number
    pageSize: 10
    pageNum: number
}

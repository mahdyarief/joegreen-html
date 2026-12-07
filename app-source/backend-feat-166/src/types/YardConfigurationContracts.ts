import { YARD } from "../constants/YardConstants";

export type YardStatus = (typeof YARD.STATUS)[keyof typeof YARD.STATUS];
export type YardLaneStatus =
    (typeof YARD.LANE_STATUS)[keyof typeof YARD.LANE_STATUS];
export interface YardCandidateOption {
    id: string;
    code: string;
    suggestedName: string;
}
export interface YardAvailableLane {
    BcResourceId: string;
    no: string;
    name: string;
}
export interface YardCandidateLanes {
    YardCandidateId: string;
    code: string;
    suggestedName: string;
    membershipVersion: number;
    lanes: YardAvailableLane[];
}
export interface YardConfigurationRecord {
    id: string;
    code: string;
    name: string;
    status: YardStatus;
    availableLaneCount: number;
    yardCapacityMeters: number | null;
}
export interface YardConfigurationList {
    count: number;
    records: YardConfigurationRecord[];
    page: number;
    pageSize: number;
    pageNum: number;
}
export interface YardLaneDetail extends YardAvailableLane {
    laneStatus: YardLaneStatus;
    capacityMeters: number | null;
}
/** Shared Detail and Edit data, including conflict versions and retained Missing Lanes. */
export interface YardConfigurationDetail extends YardConfigurationRecord {
    YardCandidateId: string;
    version: number;
    membershipVersion: number;
    lanes: YardLaneDetail[];
}

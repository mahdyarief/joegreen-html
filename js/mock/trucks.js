// Shape follows GET /v1/trucks in backend-feat-166.
export const trucks = [
  { id: 1, size: "SMALL", maxLoadTon: 4, belowToleranceTon: 0.5, aboveToleranceTon: 0.3, status: "ACTIVE", imageUrl: "assets/truck.png" },
  { id: 2, size: "MEDIUM", maxLoadTon: 8, belowToleranceTon: 1, aboveToleranceTon: 0.5, status: "ACTIVE", imageUrl: "assets/truck.png" },
  { id: 3, size: "LARGE", maxLoadTon: 16, belowToleranceTon: 2, aboveToleranceTon: 1, status: "INACTIVE", imageUrl: "assets/truck.png" },
  { id: 4, size: "TRAILER", maxLoadTon: 24, belowToleranceTon: 2, aboveToleranceTon: 1.5, status: "ACTIVE", imageUrl: "assets/truck.png" },
];

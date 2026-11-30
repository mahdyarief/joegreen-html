// Shape follows the backend ListTrucksUseCase: ImageUpload nested, sizes STANDARD/MEDIUM/LARGE.
const image = (id, name) => ({ id, objectKey: `truck/image/${id}.png`, isPublic: true, originalName: name, url: "assets/truck.png" });

const seed = [
  ["trk-01", "STANDARD", 4, 0.5, 0.3, "ACTIVE", image("up-1", "standard.png"), "2026-10-02T09:00:00+07:00"],
  ["trk-02", "MEDIUM", 8, 1, 0.5, "ACTIVE", image("up-2", "medium.png"), "2026-10-03T09:00:00+07:00"],
  ["trk-03", "LARGE", 16, 2, 1, "INACTIVE", image("up-3", "large.png"), "2026-10-04T09:00:00+07:00"],
  ["trk-04", "STANDARD", 5, 0.6, 0.4, "ACTIVE", image("up-4", "standard-5.png"), "2026-10-05T09:00:00+07:00"],
  ["trk-05", "MEDIUM", 9, 1.1, 0.6, "ACTIVE", null, "2026-10-06T09:00:00+07:00"],
  ["trk-06", "LARGE", 18, 2.2, 1.2, "ACTIVE", image("up-6", "large-18.png"), "2026-10-07T09:00:00+07:00"],
  ["trk-07", "STANDARD", 6, 0.7, 0.45, "INACTIVE", image("up-7", "standard-6.png"), "2026-10-08T09:00:00+07:00"],
  ["trk-08", "MEDIUM", 10, 1.3, 0.7, "ACTIVE", image("up-8", "medium-10.png"), "2026-10-09T09:00:00+07:00"],
  ["trk-09", "LARGE", 20, 2.5, 1.4, "ACTIVE", image("up-9", "large-20.png"), "2026-10-10T09:00:00+07:00"],
  ["trk-10", "STANDARD", 4.5, 0.55, 0.35, "ACTIVE", image("up-10", "standard-45.png"), "2026-10-11T09:00:00+07:00"],
  ["trk-11", "MEDIUM", 7, 0.9, 0.5, "INACTIVE", image("up-11", "medium-7.png"), "2026-10-12T09:00:00+07:00"],
  ["trk-12", "LARGE", 15, 1.9, 1, "ACTIVE", image("up-12", "large-15.png"), "2026-10-13T09:00:00+07:00"],
];

export const trucks = seed.map(([id, size, maxLoadTon, belowToleranceTon, aboveToleranceTon, status, ImageUpload, createdAt], i) => ({
  id,
  size,
  maxLoadTon,
  belowToleranceTon,
  aboveToleranceTon,
  status,
  ImageUploadId: ImageUpload?.id ?? null,
  ImageUpload,
  createdAt,
  updatedAt: createdAt,
  deletedAt: null,
  _image: i % 4 === 0 ? "assets/truck.png" : "assets/truck.png",
}));

// These ids are refused by remove() (backend guard for trucks used by active orders).
export const TRUCK_IN_USE_IDS = ["trk-01"];

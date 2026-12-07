export const USER_GUIDE_FILE_CONFIG = {
  pdf: {
    label: "PDF",
    badgeLabel: "PDF",
    displayName: "PDF manual",
    context: "user-guide:pdf",
    mimeType: "application/pdf",
    extension: "pdf",
    maxSizeBytes: 20 * 1024 * 1024,
    maxSizeLabel: "20 MB",
    color: "#c0392b",
    backgroundColor: "#fdf0ee",
    borderColor: "#efc5bf",
  },
  video: {
    label: "MP4",
    badgeLabel: "Video",
    displayName: "training video",
    context: "user-guide:video",
    mimeType: "video/mp4",
    extension: "mp4",
    maxSizeBytes: 200 * 1024 * 1024,
    maxSizeLabel: "200 MB",
    color: "#2d7fc1",
    backgroundColor: "#edf5fc",
    borderColor: "#bfd8ed",
  },
} as const;

export const USER_GUIDE_SEARCH_MAX_LENGTH = 150;

export type UserGuideFileKind = keyof typeof USER_GUIDE_FILE_CONFIG;

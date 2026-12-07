// Simulated planning progress only; never persisted or sent to the API.
export const demoPlannedQtyByLineId: Readonly<Record<string, number>> = {
  "01a1aa9a-52f1-779c-8aac-906b72f4e977": 3,
  "01a1aa9a-52f1-779c-8aac-97b15be0033a": 10,
  "01a1aa9a-64ca-73b6-94a3-49d77c96a695": 8,
};

// Display-only stress sample: 20-character codes and 150-character names, matching BE limits.
// Used only with ?previewSoHeader=long; never merge these labels into selected SO/API data.
export const demoLongSoHeaderProject = {
  code: "PRJ-DEMO-2026-000001",
  name: "Integrated Precast Panel Construction for the Northern Waterfront Residential and Commercial Development with Community Facilities and Infrastructure Works Phase Two".slice(0, 150),
  Customer: {
    registrationNumber: "CUST-DEMO-2026-00001",
    company: "International Sustainable Building Materials Manufacturing and Construction Engineering Services for Residential Commercial and Industrial Developments Private Limited".slice(0, 150),
  },
};

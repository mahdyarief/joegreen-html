# QR Label Print Benchmark

## Objective

This document records QR label export benchmark results for the worker path.

It is intended to:

- keep a simple performance record
- support backend and worker discussions with real numbers
- provide a reusable format for future benchmark runs

## Benchmark Setup

### Baseline Run

- Date: `10 April 2026`
- Execution path: `worker export`
- Batch size: `1001 bundles`
- QR concurrency: `4`
- DB chunk size: `100`
- Environment: `normal local run`

### Docker Constraint Runs

- Date: `10 April 2026`
- Execution path: `worker export`
- Batch size: `1001 bundles`
- QR concurrency: `4`
- DB chunk size: `100`
- Environment: `Docker Desktop on Windows`

## Results

### Baseline

| Metric | Value |
| --- | --- |
| Total duration | `45.742s` |
| Throughput | `21.9 bundles/sec` |
| Average time per bundle | `45.7 ms` |
| Final PDF metadata commit | `38ms` |

### Docker Constraints

| Profile | Total Duration | Throughput | Peak Observed Memory | Status |
| --- | ---: | ---: | ---: | --- |
| `512MiB / 1 CPU` | `104.673s` | `9.56 bundles/sec` | `153.4MiB` | Stable |
| `1GiB / 1 CPU` | `98.834s` | `10.13 bundles/sec` | `167MiB` | Stable |
| `512MiB / 2 CPU` | `100.019s` | `10.01 bundles/sec` | `143MiB` | Stable |
| `1GiB / 2 CPU` | `98.788s` | `10.13 bundles/sec` | `145.7MiB` | Stable |

## Key Findings

- The worker completed all tested runs successfully.
- `512MiB` memory was already sufficient for the tested `1001 bundle` export.
- Increasing memory from `512MiB` to `1GiB` did not materially improve throughput.
- Increasing CPU from `1` to `2` also did not materially improve throughput in the tested Docker setup.
- The current export path appears to be memory-efficient.
- The current export path does not currently show strong scaling from additional container CPU in this benchmark environment.

## Interpretation

The current implementation uses bounded async concurrency inside a single Node.js process. This improves throughput and keeps memory usage controlled, but it is not equivalent to true multi-core parallel execution.

For that reason, the Docker benchmark should be interpreted carefully:

- additional memory provided headroom, but no strong performance gain
- additional CPU also did not produce a significant speedup in this setup
- this suggests the current workload behaves as a mixed CPU and I/O pipeline inside a single process

This does **not** mean extra CPU is never useful. It only means the current implementation did not show meaningful scaling from `1 CPU` to `2 CPU` in this Docker Desktop benchmark.

## Recommendation

- Treat `1 CPU / 512MiB` as the smallest profile that has already proven stable for this workload.
- Treat `1GiB` memory as optional headroom, not a current performance requirement.
- If further optimization is needed, prioritize:
  - stage-level profiling
  - bounded concurrency tuning
  - only then multi-process or worker-thread evaluation

## Not Measured

The following were not measured in these runs:

- per-function CPU profiling
- detailed memory profiling over time
- storage provider latency breakdown
- native Linux production benchmark comparison
- visual PDF parity checklist

## Benchmark Template

Use this format for future benchmark entries:

```text
Date:
Execution path:
Batch size:
QR concurrency:
DB chunk size:
Environment:

Profile:
Total duration:
Throughput:
Average time per bundle:
Peak observed memory:
Status:

Notes:
```

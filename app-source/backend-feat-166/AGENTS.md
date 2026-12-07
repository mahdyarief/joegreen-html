# JoeGreen Backend Instructions

## General

- Follow the existing backend architecture and repository conventions.
- Provide senior-level, industry-standard solutions that are efficient, effective, clean, maintainable, and proportionally scalable.
- Apply KISS and DRY pragmatically; avoid overengineering and premature abstractions.
- Keep database queries lightweight, bounded, index-aware, and free from unnecessary round trips or N+1 patterns.
- Do not scan the entire repository by default. Expand context progressively from the affected module.
- Preserve unrelated worktree changes.

## Language

- Use English for code comments, API documentation, admin-facing copy, and technical documentation.

## Task Guidance

Read only the guidance relevant to the task:

- Architecture: `.agents/workflows/architecture.md`
- Non-trivial fullstack work: `.agents/workflows/fullstack-feature-workflow.md`
- Testing: `.agents/workflows/testing.md`
- Swagger/OpenAPI: `.agents/workflows/swagger-docs.md`
- Redis: `.agents/rules/redis.md`
- BullMQ: `.agents/rules/bullmq.md`

Feature-specific documents remain the source of truth for business rules and current behavior.

## Documentation

- Update documentation when behavior, configuration, or API contracts change.
- Preserve existing terminology, document structure, and cross-links.
- Keep implementation history out of canonical feature documents.
- Remove or archive completed implementation plans after durable decisions are transferred.
- Document only behavior confirmed by code, tests, or approved requirements.
- Keep secrets, credentials, private payloads, and unpublished customer information out of documentation.

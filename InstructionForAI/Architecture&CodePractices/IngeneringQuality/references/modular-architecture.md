# Modular architecture

## 1. Define ownership

Each module should have an understandable responsibility, canonical data and contracts, and a visible boundary. A cross-cutting function does not automatically justify a shared module.

## 2. Direct dependencies

Business rules depend on stable contracts, not transport, storage, or UI details. Outer layers may compose implementations. Document allowed dependencies and check for cycles when the project has a suitable mechanism.

## 3. Control the API

Expose a deliberate public API. Consumers use that API; internal details remain private. Avoid accidental global exports and imports that bypass ownership boundaries.

## 4. Preserve scope

A local fix does not authorize a migration of the entire architecture. Recommend a broader restructuring separately if it exceeds the request.

## 5. Document and verify

Keep documentation of responsibilities, boundaries, contracts, and checks current when they change. Run relevant project checks and report their actual scope.

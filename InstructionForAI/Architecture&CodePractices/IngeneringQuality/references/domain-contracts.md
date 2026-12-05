# Domain contracts

## Single owner

Define each shared model in the domain that owns its meaning. Avoid competing versions and permissive types that erase useful distinctions.

## Preserve semantics

Specify units, precision, identity, missing values, status, provenance, and version when they affect interpretation. Do not invent precision or missing facts.

## Validate at boundaries

Static types do not validate data received at runtime. Validate untrusted inputs at the boundary and return explicit errors. Serialized formats and shared contracts may justify an executable schema; choose one source of truth and avoid drift between code and schema.

## Evolution

Document compatibility, migrations, and versions. Use a backward-compatible evolution or an explicit migration when a persisted contract changes. Generation and language choices depend on the project.

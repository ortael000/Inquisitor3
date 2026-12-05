# Use cases and effects

Separate business decisions from technical effects when that boundary clarifies behavior or makes it verifiable.

- A use case receives explicit dependencies through narrow contracts.
- Pure decision functions take values and return decisions without ambient access to the network, environment, clock, storage, or console.
- Adapters perform effects and translate external formats into domain contracts.
- Repositories express business read/write needs, while persistence implementations remain in a technical layer.
- Distinguish success, absence, incomplete results, and failure; hiding an error as success or an empty value can destroy information.
- Add an abstraction or port only when it clarifies a real boundary; a tiny function does not need a generic framework.

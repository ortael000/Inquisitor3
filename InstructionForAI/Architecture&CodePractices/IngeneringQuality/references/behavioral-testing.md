# Behavioral testing

## Start from an oracle

A useful test expresses an expected result independent of the implementation. Derive assertions from a rule, contract, edge case, or agreed example; do not merely copy the steps of the algorithm being tested.

## Choose the appropriate level

- Unit test: pure decision or isolated function.
- Contract test: adapter compared with its expected interface.
- Integration test: collaboration across real boundaries with controlled services.
- End-to-end test: representative, limited user journey.
- Architecture test: import or dependency rule.

These levels are options; choose according to repository risk and resources.

## Cases to cover

Check success, absence, edge cases, failures, and useful recovery. For adapters, use offline fixtures for pagination, partial content, unusual formats, and invalid responses. Also check observable effects and their order when it matters.

## Proportion and reporting

Avoid redundant tests and mocks that reproduce the implementation. Run the documented command, state exactly what it covers, and note unverified behavior. Do not invent external-probe results.

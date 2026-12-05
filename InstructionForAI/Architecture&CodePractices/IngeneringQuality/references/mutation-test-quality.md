# Mutation testing quality

Mutations are plausible faults deliberately introduced to check whether tests detect regressions. Target critical rules, not every line.

## Choose faults

Derive mutations from requirements and credible mistakes: reversed bounds, removed conditions, incorrect results, swallowed errors, changed effect order, or partial transactions. The test oracle must come from the contract, not the mutated code.

## Read the results

- **Killed:** a test failed because of the fault.
- **Survived:** the fault was accepted; investigate the oracle or whether the fault matters.
- **Invalid:** compilation, setup, or harness failed; this is not a killed fault.
- **Equivalent:** the change does not affect relevant behavior.

Report the denominator, invalid/excluded faults, and targeted scope. A score is neither proof of correctness nor a measure of exhaustive coverage.

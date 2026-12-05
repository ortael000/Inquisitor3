# Architecture checks

Automate a rule when its violation is observable and the check can verify it reliably.

## Suitable rules

Examples: prohibiting imports between layers, requiring public APIs, preventing cycles, enforcing dependency limits, or checking generated contract consistency. Start by documenting the rule, legitimate exceptions, and its owner.

## Design the check

Use the module graph or language-appropriate syntax/resolution analysis when text search would be fragile. Define the analyzed scope, dynamic imports, aliases, tests and scripts, and behavior when resolution is unknown. A silently incomplete check creates false confidence.

## Prove the check

Test valid and invalid cases, including alternate paths and known false positives. Document the command, runtime cost, and limits. Do not add a compiler or checking tool only because a skill example uses one.

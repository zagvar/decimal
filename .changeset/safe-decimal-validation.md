---
"@zagvar/decimal": patch
---

Prevent malformed positive and negative decimal validation from throwing non-Zod errors, and reject JSON decimal literals whose canonical expansion exceeds the contract length limit.

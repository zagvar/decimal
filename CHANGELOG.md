# @zagvar/decimal

## 0.1.2

### Patch Changes

- c8756b6: Prevent malformed positive and negative decimal validation from throwing non-Zod errors, and reject JSON decimal literals whose canonical expansion exceeds the contract length limit.

## 0.1.1

### Patch Changes

- f483c2c: Add lossless JSON decimal-literal canonicalization helpers.

## 0.1.0

### Minor Changes

- b3f7603: Add strict canonical decimal-string contracts and exact Big.js arithmetic.

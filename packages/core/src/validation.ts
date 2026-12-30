/** TypeScript numbers can exceed the allowed range or be non-finite. */
function checkNumber(value: number, label: string, min = -Infinity, max = Infinity) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`Invalid ${label}: ${value}`);
  }
  return value;
}

export { checkNumber };

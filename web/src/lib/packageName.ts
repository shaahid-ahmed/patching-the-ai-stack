/** PyPI treats case, underscores, dots and hyphens in a name as equivalent. */
export const canonicalPackage = (name: string) =>
  name.trim().toLowerCase().replace(/[\s_.]+/g, "-");

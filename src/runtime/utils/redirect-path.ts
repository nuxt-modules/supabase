// Browsers read `//host` as another host, `\` as `/`, and ignore tabs and line breaks in a URL
export const isLocalPath = (path: unknown): path is string =>
  typeof path === 'string' && /^\/(?![\t\n\r]*[/\\])/.test(path)

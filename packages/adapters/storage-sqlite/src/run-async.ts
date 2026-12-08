// node:sqlite is synchronous. This turns its errors into rejections, as callers of a port expect.
export function runAsync<Value>(work: () => Value): Promise<Value> {
  return new Promise((resolve) => {
    const value = work();
    resolve(value);
  });
}

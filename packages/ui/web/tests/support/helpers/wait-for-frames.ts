// Gives observers and React updates time to run, before checking that something did not change.
export async function waitForFrames(count = 5): Promise<void> {
  for (let frame = 0; frame < count; frame++) {
    await new Promise(requestAnimationFrame);
  }
}

/** True only if the ad was watched to the end; a failed or broken one earns nothing. */
export async function watchForReward(show: () => Promise<boolean>): Promise<boolean> {
  try {
    return await show();
  } catch {
    return false;
  }
}

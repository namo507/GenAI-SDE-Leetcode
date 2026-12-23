/** True in the Mac app (macos/), where everything runs on the person's own computer. Set by scripts/build.mjs. */
export const desktop = process.env.PHD_DESKTOP === '1';

/** Where saved work lives, as the interface says it. */
export const device = desktop ? 'this Mac' : 'this browser';
export const here = desktop ? 'on this Mac' : 'in this browser';

/** Shown when the refresh job cannot be reached. */
export const refreshHelp = desktop ? 'Refresh is not responding. Quit the app and open it again.'
  : 'Deep refresh runs in the local workspace (npm run dev). This copy shows the last saved results.';

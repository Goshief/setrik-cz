/**
 * Some Windows volumes report EISDIR instead of EINVAL when readlink is
 * called for a regular file. Webpack treats EINVAL as "not a symlink".
 * Normalize only that platform-specific mismatch during local builds.
 */
if (process.platform === "win32") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Preloaded CommonJS shim must patch fs synchronously.
  const fs = require("node:fs");
  const normalize = (error) => {
    if (error && error.code === "EISDIR" && error.syscall === "readlink") {
      error.code = "EINVAL";
    }
    return error;
  };

  const originalReadlink = fs.readlink;
  fs.readlink = function readlinkCompat(...args) {
    const callback = args[args.length - 1];
    if (typeof callback === "function") {
      args[args.length - 1] = (error, value) => callback(normalize(error), value);
    }
    return originalReadlink.apply(this, args);
  };

  const originalReadlinkSync = fs.readlinkSync;
  fs.readlinkSync = function readlinkSyncCompat(...args) {
    try {
      return originalReadlinkSync.apply(this, args);
    } catch (error) {
      throw normalize(error);
    }
  };

  const originalPromiseReadlink = fs.promises.readlink.bind(fs.promises);
  fs.promises.readlink = async function promiseReadlinkCompat(...args) {
    try {
      return await originalPromiseReadlink(...args);
    } catch (error) {
      throw normalize(error);
    }
  };
}

// Whether a path lies under a folder. Either separator ends the folder: on Windows C:\work\api\src is
// under C:\work\api, and /work/api-old is not under /work/api.
export function isUnder(directory: string, folder: string): boolean {
  return directory.startsWith(folder) && /[\\/]/.test(directory.charAt(folder.length));
}

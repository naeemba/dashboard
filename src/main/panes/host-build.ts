// What the app does with a pane host of another build, at launch and after each exit (panes-decision-3). The
// protocol version says only whether the two can talk; a host of the same version but an older build
// still runs that build's code in memory, so a fix to the host or to node-pty never reaches a pane
// until the host is gone. A host too old to say its build counts as another build.
//
// - adopt: the host is this build's.
// - replace: it is another build's and holds no shells, so nothing is lost by quitting it.
// - keep-older: it holds shells. At launch it is replaced all the same, every pane started again
//   (pane-host-client.ts's replaceAtLaunch); after launch, one a shell held up is kept, and the person
//   is told terminals run on another version, with the updates dialog's row to replace it now.
export type HostBuildVerdict = 'adopt' | 'replace' | 'keep-older';

export function hostBuildVerdict(appBuild: string, hostBuild: string | undefined, shells: number): HostBuildVerdict {
  if (hostBuild === appBuild) return 'adopt';
  return shells === 0 ? 'replace' : 'keep-older';
}

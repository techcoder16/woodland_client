// A reply carries the whole earlier conversation underneath; this separates it
// so it can be shown folded. Returns [new text, quoted text].
export const splitQuoted = (body: string): [string, string] => {
  const at = body.search(/^(>|On .{5,200}wrote:|-{3,} ?Original Message|_{10,}|From: .+)/m);
  return at > 0 ? [body.slice(0, at).trim(), body.slice(at).trim()] : [body.trim(), ""];
};

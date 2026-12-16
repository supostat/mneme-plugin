// Readers of a skill's text shared by the guards that hold it: scripts/check-skill-handoff.mjs
// anchors clauses inside a section or a list item, scripts/check-contract-snapshots.mjs compares
// a whole section or list item with its snapshot. One reader for both, so a section or an item
// means the same span of text to every guard.

export const normalize = (text) => text.replace(/\s+/g, ' ');

export const sectionOf = (text, heading) => {
  const start = text.search(heading);
  if (start === -1) return null;
  const level = text.slice(start).match(/^#+/)[0].length;
  const bodyStart = text.indexOf('\n', start) + 1;
  const nextHeading = new RegExp(`^#{1,${level}} `, 'm').exec(text.slice(bodyStart));
  return text.slice(start, nextHeading === null ? undefined : bodyStart + nextHeading.index);
};

export const listItemOpenedBy = (text, opening) => {
  const start = text.search(opening);
  if (start === -1) return null;
  const [firstLine, ...followingLines] = text.slice(start).split('\n');
  const end = followingLines.findIndex((line) => line.trim() === '' || /^(?:- |\d+\. )/.test(line));
  return [firstLine, ...(end === -1 ? followingLines : followingLines.slice(0, end))].join('\n');
};

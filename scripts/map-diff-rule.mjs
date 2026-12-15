export const DIFF_SINCE_ARGUMENTS = ['diff', '--name-only'];
export const UNTRACKED_LISTING_ARGUMENTS = ['ls-files', '--others', '--exclude-standard'];
export const DIFF_SINCE_LITERAL = `git ${DIFF_SINCE_ARGUMENTS.join(' ')} <commit>`;
export const UNTRACKED_LISTING_LITERAL = `git ${UNTRACKED_LISTING_ARGUMENTS.join(' ')}`;
export const DIFF_RULE_LITERALS = [DIFF_SINCE_LITERAL, UNTRACKED_LISTING_LITERAL];

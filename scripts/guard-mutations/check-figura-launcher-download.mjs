const launcher = 'figura/bin/launch.sh';
const trapLine = 'trap abandon_download INT TERM HUP';
const killCurl = '  kill "$curl_pid" 2>/dev/null || true\n';
const reapCurl = '  wait "$curl_pid" 2>/dev/null || true\n';
const guardFile = 'scripts/check-figura-launcher.sh';

export const guard = ['sh', guardFile];

export const mutations = [
  {
    label: 'the sweep keeps the unpack directory of a dead launcher',
    file: launcher,
    find: '|| rm -rf "$orphan"',
    replace: '|| :',
    expect: 'orphan-sweep: the unpack directory of a dead launcher was left',
  },
  {
    label: 'the sweep no longer asks whether the launcher is alive',
    file: launcher,
    find: 'kill -0 "$orphan_pid" 2>/dev/null || rm -rf "$orphan"',
    replace: 'rm -rf "$orphan"',
    expect: 'orphan-sweep: the unpack directory of a live launcher was removed',
  },
  {
    label: 'the sweep treats a non-pid suffix as a pid',
    file: launcher,
    find: "'' | *[!0-9]*) continue ;;",
    replace: "'') continue ;;",
    expect: 'orphan-sweep: an unpack directory without a pid suffix was removed',
  },
  {
    label: 'the sweep reads the pid after the last dot of any name',
    file: launcher,
    find: 'orphan_pid=${orphan#"$cache_dir/.unpack."}',
    replace: 'orphan_pid=${orphan##*.}',
    expect: 'orphan-sweep: a directory outside the .unpack.<pid> form was removed',
  },
  {
    label: 'an unpack directory that cannot be removed stops the launcher',
    file: launcher,
    find: 'rm -rf "$orphan" 2>/dev/null || true',
    replace: 'rm -rf "$orphan"',
    expect: 'orphan-sweep-readonly: an unpack directory that cannot be removed blocked the start',
  },
  {
    label: 'the sweep runs only on a cache miss',
    file: launcher,
    find: '\nremove_orphan_unpacks\n',
    replace: '\n[ -x "$cache_bin" ] || remove_orphan_unpacks\n',
    expect: 'orphan-sweep: the unpack directory of a dead launcher was left',
  },
  {
    label: 'TERM is no longer trapped during the download',
    file: launcher,
    find: trapLine,
    replace: 'trap abandon_download INT HUP',
    expect: 'interrupt-TERM: the unpack directory was left',
  },
  {
    label: 'HUP is no longer trapped during the download',
    file: launcher,
    find: trapLine,
    replace: 'trap abandon_download INT TERM',
    expect: 'interrupt-HUP: the unpack directory was left',
  },
  {
    label: 'the trap waits for curl without killing it',
    file: launcher,
    find: killCurl,
    replace: '',
    expect: 'interrupt-TERM: the launcher did not exit after the signal',
  },
  {
    label: 'the trap leaves curl running',
    file: launcher,
    find: killCurl + reapCurl,
    replace: '',
    expect: 'interrupt-TERM: curl outlived the launcher',
  },
  {
    label: 'the interrupted download is no longer named on stderr',
    file: launcher,
    find: 'download interrupted by a signal',
    replace: 'download stopped by a signal',
    expect: 'interrupt-TERM: stderr does not name the interrupted download',
  },
  {
    label: 'the slow curl creates its pid file without the pid',
    file: guardFile,
    find: 'printf \'%s\' "$$" >"$(dirname "$0")/curl.pid"',
    replace: ': >"$(dirname "$0")/curl.pid"',
    expect: 'interrupt-TERM: the download never started',
  },
  {
    label: "the launcher's exit status is recorded empty",
    file: guardFile,
    find: 'printf \'%s\' "$?" >"$dir/exit_status"',
    replace: ': >"$dir/exit_status"',
    expect: 'interrupt-TERM: the launcher did not exit after the signal',
  },
];

// Publishes the current master to GitHub (branch main), which rebuilds the web app on GitHub Pages:
//   node tools/publish.mjs ["what changed"]
// The public repository has its own history: each publish is one commit holding master's files as they are now. The
// local history (older commits held the owner's phone serials and paths) never leaves this PC.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
// Git for Windows moved its CA bundle; the global config still points at the old one (owner's notes)
const ca = 'C:/Program Files/Git/ucrt64/etc/ssl/certs/ca-bundle.crt';
const net = fs.existsSync(ca) ? ['-c', `http.sslcainfo=${ca}`] : [];

if (git('status', '--porcelain')) throw new Error('commit your changes on master first');
// never publish personal details: the words to look for are in tools/private-words.txt, one per line, which is not
// in the repository (it would publish them)
const words = fs.existsSync('tools/private-words.txt') ? fs.readFileSync('tools/private-words.txt', 'utf8').split(/\r?\n/).map((w) => w.trim()).filter(Boolean) : [];
if (!words.length) throw new Error('tools/private-words.txt is missing: list the personal details that must never be published');
let leak = '';
try {
  leak = execFileSync('git', ['grep', '-I', '-l', '-i', '-F', ...words.flatMap((w) => ['-e', w]), 'master'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
} catch {
  /* git grep exits 1 when nothing matches: good */
}
if (leak) throw new Error(`personal details in: ${leak}`);
const tree = git('rev-parse', 'master^{tree}');
let parent = [];
try {
  parent = ['-p', git('rev-parse', '--verify', 'public')];
  if (git('rev-parse', 'public^{tree}') === tree) {
    console.log('nothing new to publish');
    process.exit(0);
  }
} catch {
  /* first publish */
}
const msg = process.argv[2] ?? `Kitten Snacks ${git('log', '-1', '--format=%s', 'master')}`;
const commit = execFileSync('git', ['commit-tree', tree, ...parent, '-m', `${msg}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`], { encoding: 'utf8' }).trim();
git('branch', '-f', 'public', commit);
execFileSync('git', [...net, 'push', 'origin', 'public:main'], { stdio: 'inherit' });
console.log(`published ${commit.slice(0, 7)}: https://rockenrooster.github.io/kitten-snacks/ updates in about a minute`);

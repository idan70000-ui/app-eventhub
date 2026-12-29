const test = require('node:test');
const assert = require('node:assert');
const { ListObjectsV2Command, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
const { backupFilename, keysToDelete, pruneOldBackups, NAME_RE } = require('./backup');

const P = 'mongodb/';
const key = (d) => `${P}eventhub-backup-2026-12-${String(d).padStart(2, '0')}_00-00-00.archive.gz`;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => key(from + i));

class FakeS3 {
  constructor(keys) {
    this.keys = [...keys];
  }

  async send(command) {
    if (command instanceof ListObjectsV2Command) {
      const all = this.keys.filter((k) => k.startsWith(command.input.Prefix));
      const start = command.input.ContinuationToken ? Number(command.input.ContinuationToken) : 0;
      const page = all.slice(start, start + 2);
      const more = start + 2 < all.length;
      return {
        Contents: page.map((Key) => ({ Key })),
        IsTruncated: more,
        NextContinuationToken: more ? String(start + 2) : undefined,
      };
    }
    if (command instanceof DeleteObjectsCommand) {
      const gone = new Set(command.input.Delete.Objects.map((o) => o.Key));
      this.keys = this.keys.filter((k) => !gone.has(k));
      return {};
    }
    throw new Error('unexpected command');
  }
}

test('filename contains the date and the right extension', () => {
  const name = backupFilename(new Date('2026-12-29T03:05:09Z'));
  assert.strictEqual(name, 'eventhub-backup-2026-12-29_03-05-09.archive.gz');
  assert.match(backupFilename(), NAME_RE);
});

test('fewer than 7 backups: nothing is deleted', () => {
  assert.deepStrictEqual(keysToDelete(range(1, 5), 7), []);
});

test('exactly 7 backups: nothing is deleted', () => {
  assert.deepStrictEqual(keysToDelete(range(1, 7), 7), []);
});

test('more than 7: deletes only the oldest, whatever the input order', () => {
  const shuffled = [5, 1, 9, 3, 7, 2, 10, 4, 8, 6].map(key);
  assert.deepStrictEqual(keysToDelete(shuffled, 7), [key(1), key(2), key(3)]);
});

test('files that are not backups are never deleted', () => {
  const keys = [...range(1, 8), `${P}notes.txt`, `${P}other.archive.gz`];
  assert.deepStrictEqual(keysToDelete(keys, 7), [key(1)]);
});

test('prune leaves exactly the 7 newest, across several list pages', async () => {
  const s3 = new FakeS3([...range(1, 12), `${P}notes.txt`]);
  const deleted = await pruneOldBackups(s3, 'bucket', P, 7);
  assert.strictEqual(deleted.length, 5);
  const remaining = s3.keys.filter((k) => NAME_RE.test(k.split('/').pop())).sort();
  assert.deepStrictEqual(remaining, range(6, 12));
  assert.ok(s3.keys.includes(`${P}notes.txt`));
});

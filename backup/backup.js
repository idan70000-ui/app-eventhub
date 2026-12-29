#!/usr/bin/env node
// Back up MongoDB to S3: dump, compress, upload with a date in the name, keep the last 7.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const {
  S3Client,
  PutObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} = require('@aws-sdk/client-s3');

const NAME_PREFIX = 'eventhub-backup-';
const NAME_SUFFIX = '.archive.gz';
const NAME_RE = /^eventhub-backup-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.archive\.gz$/;

function log(level, message) {
  console.log(`${new Date().toISOString()} ${level} ${message}`);
}

function backupFilename(now = new Date()) {
  const stamp = now.toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-');
  return `${NAME_PREFIX}${stamp}${NAME_SUFFIX}`;
}

async function dumpDatabase(mongoUri, destPath) {
  const child = spawn('mongodump', [`--uri=${mongoUri}`, '--archive', '--gzip'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  const exited = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });

  const [, code] = await Promise.all([pipeline(child.stdout, fs.createWriteStream(destPath)), exited]);
  if (code !== 0) throw new Error(`mongodump failed: ${stderr.trim()}`);
  if (fs.statSync(destPath).size === 0) throw new Error('mongodump produced an empty archive');
}

function keysToDelete(keys, keep) {
  const ours = keys.filter((k) => NAME_RE.test(k.split('/').pop())).sort();
  return ours.length > keep ? ours.slice(0, ours.length - keep) : [];
}

async function listKeys(s3, bucket, prefix) {
  const keys = [];
  let token;
  do {
    const res = await s3.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }),
    );
    for (const obj of res.Contents || []) keys.push(obj.Key);
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return keys;
}

async function pruneOldBackups(s3, bucket, prefix, keep) {
  const old = keysToDelete(await listKeys(s3, bucket, prefix), keep);
  for (let i = 0; i < old.length; i += 1000) {
    const batch = old.slice(i, i + 1000);
    const res = await s3.send(
      new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: batch.map((Key) => ({ Key })) } }),
    );
    if (res.Errors && res.Errors.length > 0) {
      throw new Error(`failed to delete: ${res.Errors.map((e) => e.Key).join(', ')}`);
    }
  }
  return old;
}

async function main() {
  const mongoUri = process.env.MONGO_URI;
  const bucket = process.env.S3_BUCKET;
  if (!mongoUri || !bucket) {
    log('ERROR', 'MONGO_URI and S3_BUCKET environment variables are required');
    return 2;
  }

  let prefix = process.env.S3_PREFIX ?? 'mongodb/';
  if (prefix && !prefix.endsWith('/')) prefix += '/';
  const keep = parseInt(process.env.BACKUP_KEEP ?? '7', 10);
  if (!Number.isInteger(keep) || keep < 1) {
    log('ERROR', 'BACKUP_KEEP must be an integer of at least 1');
    return 2;
  }

  const s3 = new S3Client({ region: process.env.AWS_REGION });
  const name = backupFilename();
  const key = prefix + name;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eventhub-backup-'));

  try {
    const file = path.join(tmp, name);
    log('INFO', 'Dumping database');
    await dumpDatabase(mongoUri, file);
    const size = fs.statSync(file).size;
    log('INFO', `Dump ready: ${name} (${size} bytes)`);

    log('INFO', `Uploading to s3://${bucket}/${key}`);
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: fs.createReadStream(file),
        ContentLength: size,
      }),
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  for (const k of await pruneOldBackups(s3, bucket, prefix, keep)) {
    log('INFO', `Deleted old backup: ${k}`);
  }
  log('INFO', `Done. Keeping the latest ${keep} backups.`);
  return 0;
}

module.exports = { backupFilename, dumpDatabase, keysToDelete, listKeys, pruneOldBackups, NAME_RE };

if (require.main === module) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      log('ERROR', `Backup failed: ${err.message}`);
      process.exit(1);
    },
  );
}

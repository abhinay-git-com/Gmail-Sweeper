const express = require('express');
const { ImapFlow } = require('imapflow');
const path = require('path');
const fs = require('fs').promises;

const BLOCKLIST_PATH = path.join(__dirname, 'blocklist.json');

const getBlocklist = async () => {
  try {
    const data = await fs.readFile(BLOCKLIST_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
};

const saveBlocklist = async (list) => {
  await fs.writeFile(BLOCKLIST_PATH, JSON.stringify(list, null, 2), 'utf8');
};

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to create IMAP client from request headers
const getImapClient = (req) => {
  const email = req.headers['x-gmail-user'];
  const pass = req.headers['x-gmail-pass'];
  
  if (!email || !pass) {
    throw new Error('Missing email or app password in request headers.');
  }

  return new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: email,
      pass: pass
    },
    logger: false,
    clientInfo: {
      name: 'GmailSweeper',
      version: '1.0.0'
    }
  });
};

// Helper to find the trash mailbox path dynamically
const findTrashPath = async (client) => {
  const mailboxes = await client.list();
  const trashMailbox = mailboxes.find(m => m.specialUse === '\\Trash');
  if (trashMailbox) {
    return trashMailbox.path;
  }

  // Fallbacks for different locales/mail servers
  const commonTrashPaths = ['[Gmail]/Trash', '[Gmail]/Bin', 'Trash', 'Bin', 'Deleted Items'];
  for (const p of commonTrashPaths) {
    const found = mailboxes.find(m => m.path.toLowerCase() === p.toLowerCase());
    if (found) return found.path;
  }
  
  throw new Error('Unable to identify your Gmail Trash folder.');
};

// Helper to parse raw header buffer
const parseHeaders = (buffer) => {
  if (!buffer) return {};
  const text = buffer.toString();
  const lines = text.split(/\r?\n/);
  const headers = {};
  
  let currentKey = '';
  for (const line of lines) {
    if (line.startsWith(' ') || line.startsWith('\t')) {
      if (currentKey) {
        headers[currentKey] += ' ' + line.trim();
      }
    } else {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.substring(0, colonIndex).trim().toLowerCase();
        const value = line.substring(colonIndex + 1).trim();
        headers[key] = value;
        currentKey = key;
      }
    }
  }
  return headers;
};

// 1. Verify Connection Route
app.post('/api/verify', async (req, res) => {
  let client;
  try {
    client = getImapClient(req);
    await client.connect();
    
    // Attempt to select INBOX to check access using mailbox lock
    const lock = await client.getMailboxLock('INBOX');
    lock.release();
    
    res.json({ success: true, message: 'Successfully authenticated with Gmail.' });
  } catch (error) {
    console.error('Verify error:', error);
    res.status(401).json({ success: false, error: error.message });
  } finally {
    if (client) {
      try {
        await client.logout();
      } catch (e) {}
    }
  }
});

// 2. Scan Mailbox Route
app.get('/api/scan', async (req, res) => {
  let client;
  const limit = parseInt(req.query.limit, 10) || 1000;
  
  try {
    client = getImapClient(req);
    await client.connect();
    
    const lock = await client.getMailboxLock('INBOX');
    try {
      const blocklist = await getBlocklist();
      const blocklistSet = new Set(blocklist.map(email => email.toLowerCase()));

      // Get all UIDs in the mailbox
      const uids = await client.search({ all: true }, { uid: true });
      const totalInInbox = uids.length;
      
      // We want to fetch the most recent messages (which have higher UIDs/sequence numbers in Gmail)
      // Reverse to scan descending (newest first)
      uids.reverse();
      
      // Take up to the requested limit
      const targetUids = uids.slice(0, limit);
      const messages = [];

      if (targetUids.length > 0) {
        // Fetch envelopes, sizes, and the List-Unsubscribe header for the target range
        // client.fetch expects UIDs if we set options { uid: true }
        for await (const msg of client.fetch(targetUids, { 
          envelope: true, 
          size: true, 
          headers: ['list-unsubscribe', 'list-id'] 
        }, { uid: true })) {
          
          let listUnsubscribe = '';
          let listId = '';
          if (msg.headers) {
            const parsed = parseHeaders(msg.headers);
            listUnsubscribe = parsed['list-unsubscribe'] || '';
            listId = parsed['list-id'] || '';
          }

          const fromArray = msg.envelope.from || [];
          const fromAddress = fromArray.length > 0 ? fromArray[0].address : '';
          const fromName = fromArray.length > 0 ? fromArray[0].name : '';

          const isBlocked = blocklistSet.has(fromAddress.toLowerCase()) || 
                            blocklistSet.has(fromAddress.split('@')[1]?.toLowerCase());

          messages.push({
            uid: msg.uid,
            subject: msg.envelope.subject || '(No Subject)',
            from: fromArray.map(f => `${f.name || ''} <${f.address}>`).join(', '),
            fromAddress: fromAddress,
            fromName: fromName,
            date: msg.envelope.date,
            size: msg.size || 0,
            hasUnsubscribeHeader: !!listUnsubscribe,
            listId: listId,
            isBlocked: !!isBlocked
          });
        }
      }

      // Sort messages descending by UID/Date just in case they were returned out of order by the generator
      messages.sort((a, b) => b.uid - a.uid);

      res.json({
        success: true,
        totalInInbox,
        scannedCount: messages.length,
        messages
      });
    } finally {
      lock.release();
    }
  } catch (error) {
    console.error('Scan error:', error);
    res.status(500).json({ success: false, error: error.message });
  } finally {
    if (client) {
      try {
        await client.logout();
      } catch (e) {}
    }
  }
});

// 3. Move to Trash Route
app.post('/api/delete', async (req, res) => {
  let client;
  const { uids } = req.body;
  
  if (!uids || !Array.isArray(uids) || uids.length === 0) {
    return res.status(400).json({ success: false, error: 'No UIDs provided for deletion.' });
  }

  try {
    client = getImapClient(req);
    await client.connect();
    
    const lock = await client.getMailboxLock('INBOX');
    try {
      const trashPath = await findTrashPath(client);
      console.log(`Moving ${uids.length} messages to trash folder: "${trashPath}"`);
      
      // Move UIDs to Trash
      await client.messageMove(uids, trashPath, { uid: true });
      
      res.json({ success: true, message: `Successfully moved ${uids.length} messages to Trash.` });
    } finally {
      lock.release();
    }
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ success: false, error: error.message });
  } finally {
    if (client) {
      try {
        await client.logout();
      } catch (e) {}
    }
  }
});

// 4. Get Blocklist
app.get('/api/blocklist', async (req, res) => {
  try {
    const list = await getBlocklist();
    res.json({ success: true, blocklist: list });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. Add to Blocklist
app.post('/api/blocklist', async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, error: 'Email or domain to block is required.' });
  }
  
  try {
    const list = await getBlocklist();
    const item = email.trim().toLowerCase();
    if (!list.includes(item)) {
      list.push(item);
      await saveBlocklist(list);
    }
    res.json({ success: true, message: `Successfully blocked ${item}`, blocklist: list });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 6. Delete from Blocklist
app.delete('/api/blocklist', async (req, res) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ success: false, error: 'Email or domain to unblock is required.' });
  }

  try {
    const list = await getBlocklist();
    const item = email.trim().toLowerCase();
    const newList = list.filter(e => e !== item);
    await saveBlocklist(newList);
    res.json({ success: true, message: `Successfully unblocked ${item}`, blocklist: newList });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Gmail Sweeper running on http://localhost:${PORT}`);
});
